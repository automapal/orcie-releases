// Invites (D78 part (c)): the owner names a Google email and its grants ahead of time. The invited person's first sign-in with a
// VERIFIED matching email becomes approved with exactly those grants (they still need two-step). An invite is single use, lasts
// 14 days, and binds to the Google `sub` that used it.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createHash, randomBytes, randomUUID } from "node:crypto";
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
export const INVITE_TTL_MS = 14 * 24 * 60 * 60_000;
export const hashInviteToken = (t) => createHash("sha256").update(t).digest("hex");
export const normalizeEmail = (e) => e.trim().toLowerCase();
export function openSqliteInvites(dataDir, workspaceId) {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(join(dataDir, "orcie.db"));
    db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS invites (
      workspace_id TEXT NOT NULL, id TEXT NOT NULL, email TEXT NOT NULL, grants TEXT NOT NULL,
      created_at TEXT NOT NULL, expires_at TEXT NOT NULL, used_at TEXT, used_by_sub TEXT, PRIMARY KEY (workspace_id, id));
  `);
    try {
        db.exec("ALTER TABLE invites ADD COLUMN token_hash TEXT");
    }
    catch { /* already there */ }
    const q = (sql) => db.prepare(sql);
    const status = (r, now) => (r.used_at ? "used" : Date.parse(r.expires_at) <= now.getTime() ? "expired" : "open");
    const view = (r, now) => ({ id: r.id, email: r.email, status: status(r, now), createdAt: r.created_at, expiresAt: r.expires_at, grants: JSON.parse(r.grants) });
    return {
        create(email, grants, now) {
            const e = normalizeEmail(email);
            const open = q("SELECT 1 AS x FROM invites WHERE workspace_id=? AND email=? AND used_at IS NULL AND expires_at>?").get(workspaceId, e, now.toISOString());
            if (open)
                return undefined;
            const id = randomUUID();
            const createdAt = now.toISOString(), expiresAt = new Date(now.getTime() + INVITE_TTL_MS).toISOString();
            const token = randomBytes(32).toString("base64url"); // D109: the invite's own join link; only its hash is stored
            q("INSERT INTO invites (workspace_id, id, email, grants, created_at, expires_at, token_hash) VALUES (?,?,?,?,?,?,?)").run(workspaceId, id, e, JSON.stringify(grants), createdAt, expiresAt, hashInviteToken(token));
            return { id, email: e, status: "open", createdAt, expiresAt, grants, token };
        },
        list: (now) => q("SELECT id, email, grants, created_at, expires_at, used_at FROM invites WHERE workspace_id=? ORDER BY created_at DESC").all(workspaceId).map((r) => view(r, now)),
        delete(id) {
            if (Number(q("DELETE FROM invites WHERE workspace_id=? AND id=? AND used_at IS NULL").run(workspaceId, id).changes) > 0)
                return "deleted";
            return q("SELECT 1 AS x FROM invites WHERE workspace_id=? AND id=?").get(workspaceId, id) ? "used" : "missing";
        },
        update(id, grants, now) {
            const r = q("UPDATE invites SET grants=? WHERE workspace_id=? AND id=? AND used_at IS NULL AND expires_at>?").run(JSON.stringify(grants), workspaceId, id, now.toISOString());
            if (Number(r.changes) === 1)
                return "updated";
            const row = q("SELECT used_at FROM invites WHERE workspace_id=? AND id=?").get(workspaceId, id);
            return !row ? "missing" : row.used_at ? "used" : "expired";
        },
        consume(verifiedEmail, sub, now) {
            // One statement matches the open invite and marks it used, so two sign-ins racing for it can't both take it. `create` allows
            // one open invite per email, so at most one row matches.
            const r = q("UPDATE invites SET used_at=?, used_by_sub=? WHERE workspace_id=? AND email=? AND used_at IS NULL AND expires_at>? RETURNING grants")
                .get(now.toISOString(), sub, workspaceId, normalizeEmail(verifiedEmail), now.toISOString());
            return r ? JSON.parse(r.grants) : undefined;
        },
        tokenUsable: (h, now) => !!q("SELECT 1 AS x FROM invites WHERE workspace_id=? AND token_hash=? AND used_at IS NULL AND expires_at>?").get(workspaceId, h, now.toISOString()),
        consumeToken(h, email, now) {
            const r = q("UPDATE invites SET used_at=?, used_by_sub=? WHERE workspace_id=? AND token_hash=? AND email=? AND used_at IS NULL AND expires_at>? RETURNING grants")
                .get(now.toISOString(), "password", workspaceId, h, normalizeEmail(email), now.toISOString());
            return r ? JSON.parse(r.grants) : undefined;
        },
        close: () => db.close(),
    };
}
