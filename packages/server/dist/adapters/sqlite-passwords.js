// D109: members' passwords and reset links, and the sign-in failure counters. Only hashes are stored (the password never, the reset token
// as a SHA-256 hash like a D113 link). A reset is single use and lasts 24 hours.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createHash, randomBytes, randomUUID } from "node:crypto";
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
export const RESET_TTL_MS = 24 * 3_600_000;
export const EMAIL_FAILS = { max: 5, windowMs: 15 * 60_000 };
export const ADDRESS_FAILS = { max: 20, windowMs: 3_600_000 };
export const normalizeLogin = (e) => e.trim().toLowerCase();
const hashToken = (t) => createHash("sha256").update(t).digest("hex");
export const RESET_TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/;
export function openSqlitePasswords(dataDir, workspaceId) {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(join(dataDir, "orcie.db"));
    db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS member_passwords (workspace_id TEXT NOT NULL, person_id TEXT NOT NULL, hash TEXT NOT NULL, set_at TEXT NOT NULL, PRIMARY KEY (workspace_id, person_id));
    CREATE TABLE IF NOT EXISTS password_resets (
      workspace_id TEXT NOT NULL, id TEXT NOT NULL, person_id TEXT NOT NULL, token_hash TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, used_at TEXT,
      PRIMARY KEY (workspace_id, id));
    CREATE UNIQUE INDEX IF NOT EXISTS password_resets_hash ON password_resets (token_hash);
    CREATE TABLE IF NOT EXISTS password_failures (workspace_id TEXT NOT NULL, scope TEXT NOT NULL, key TEXT NOT NULL, at_ms INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS password_failures_by_key ON password_failures (workspace_id, scope, key, at_ms);
  `);
    const q = (sql) => db.prepare(sql);
    const count = (scope, key, since) => Number(q("SELECT COUNT(*) AS n FROM password_failures WHERE workspace_id=? AND scope=? AND key=? AND at_ms>?").get(workspaceId, scope, key, since).n);
    return {
        hashOf: (id) => q("SELECT hash FROM member_passwords WHERE workspace_id=? AND person_id=?").get(workspaceId, id)?.hash,
        set(id, hash, at) { q("INSERT INTO member_passwords (workspace_id, person_id, hash, set_at) VALUES (?,?,?,?) ON CONFLICT (workspace_id, person_id) DO UPDATE SET hash=excluded.hash, set_at=excluded.set_at").run(workspaceId, id, hash, at.toISOString()); },
        has: (id) => !!q("SELECT 1 AS x FROM member_passwords WHERE workspace_id=? AND person_id=?").get(workspaceId, id),
        createReset(personId, at) {
            const token = randomBytes(32).toString("base64url");
            q("UPDATE password_resets SET used_at=? WHERE workspace_id=? AND person_id=? AND used_at IS NULL").run(at.toISOString(), workspaceId, personId); // a new link replaces the old one
            q("INSERT INTO password_resets (workspace_id, id, person_id, token_hash, created_at, expires_at) VALUES (?,?,?,?,?,?)")
                .run(workspaceId, randomUUID(), personId, hashToken(token), at.toISOString(), new Date(at.getTime() + RESET_TTL_MS).toISOString());
            return token;
        },
        useReset(token, at) {
            const r = q("UPDATE password_resets SET used_at=? WHERE workspace_id=? AND token_hash=? AND used_at IS NULL AND expires_at>? RETURNING person_id")
                .get(at.toISOString(), workspaceId, hashToken(token), at.toISOString());
            return r?.person_id;
        },
        resetUsable: (token, at) => !!q("SELECT 1 AS x FROM password_resets WHERE workspace_id=? AND token_hash=? AND used_at IS NULL AND expires_at>?").get(workspaceId, hashToken(token), at.toISOString()),
        fail(email, address, at) {
            const t = at.getTime();
            q("DELETE FROM password_failures WHERE workspace_id=? AND at_ms<=?").run(workspaceId, t - ADDRESS_FAILS.windowMs);
            q("INSERT INTO password_failures (workspace_id, scope, key, at_ms) VALUES (?,?,?,?)").run(workspaceId, "email", normalizeLogin(email), t);
            q("INSERT INTO password_failures (workspace_id, scope, key, at_ms) VALUES (?,?,?,?)").run(workspaceId, "address", address, t);
        },
        locked: (email, address, at) => count("email", normalizeLogin(email), at.getTime() - EMAIL_FAILS.windowMs) >= EMAIL_FAILS.max || count("address", address, at.getTime() - ADDRESS_FAILS.windowMs) >= ADDRESS_FAILS.max,
        clearFailures(email) { q("DELETE FROM password_failures WHERE workspace_id=? AND scope='email' AND key=?").run(workspaceId, normalizeLogin(email)); },
        close: () => db.close(),
    };
}
