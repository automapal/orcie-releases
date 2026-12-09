// D98: the sqlite record behind pairing (invites and pinned key fingerprints). Rows hold fingerprints only, never a key, a nonce or
// a commit (lead's ruling in the D98 row, 82f5bf23): a handshake does not resume after a restart (the adapter's sweepOnStart ends it).
// It writes no audit rows: `pairing_approved` is the Accept route's (with the device), `peer.invite_accepted` the state machine's.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
const OUT_STATES = ["waiting", "code", "paired", "not_accepted", "failed", "cancelled"];
const IN_STATES = ["code", "confirming", "paired", "failed", "declined"];
const allowed = (direction, state) => (direction === "out" ? OUT_STATES : direction === "in" ? IN_STATES : []).includes(state);
export function openSqlitePairing(dataDir, workspaceId) {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(join(dataDir, "orcie.db"));
    db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS pairing_invites (workspace_id TEXT NOT NULL, id TEXT NOT NULL, direction TEXT NOT NULL CHECK (direction IN ('out','in')),
      peer_name TEXT NOT NULL, state TEXT NOT NULL, expires_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (workspace_id, id));
    CREATE TABLE IF NOT EXISTS pairing_pins (workspace_id TEXT NOT NULL, peer_name TEXT NOT NULL, fingerprint TEXT NOT NULL, pinned_at TEXT NOT NULL, PRIMARY KEY (workspace_id, peer_name));
  `);
    const q = (sql) => db.prepare(sql);
    const view = (r) => ({
        id: r.id, direction: r.direction, peerName: r.peer_name, state: r.state,
        ...(r.expires_at ? { expiresAt: r.expires_at } : {}), createdAt: r.created_at, updatedAt: r.updated_at,
    });
    const pinnedFp = (peer) => q("SELECT fingerprint FROM pairing_pins WHERE workspace_id=? AND peer_name=?").get(workspaceId, peer)?.fingerprint;
    const insertPin = (peer, fp, at) => q("INSERT OR IGNORE INTO pairing_pins (workspace_id, peer_name, fingerprint, pinned_at) VALUES (?,?,?,?)").run(workspaceId, peer, fp, at.toISOString());
    const tx = (f) => {
        db.exec("BEGIN IMMEDIATE");
        try {
            const r = f();
            db.exec("COMMIT");
            return r;
        }
        catch (e) {
            db.exec("ROLLBACK");
            throw e;
        }
    };
    return {
        put(row) {
            if ("code" in row)
                throw new Error("pairing: a code is live state only and never reaches disk");
            if (!allowed(row.direction, row.state))
                throw new Error(`pairing: no state ${row.state} for direction ${row.direction}`);
            q(`INSERT OR REPLACE INTO pairing_invites (workspace_id, id, direction, peer_name, state, expires_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)`)
                .run(workspaceId, row.id, row.direction, row.peerName, row.state, row.expiresAt ?? null, row.createdAt, row.updatedAt);
        },
        get(id) {
            const r = q("SELECT * FROM pairing_invites WHERE workspace_id=? AND id=?").get(workspaceId, id);
            return r ? view(r) : undefined;
        },
        list() {
            return q("SELECT * FROM pairing_invites WHERE workspace_id=? ORDER BY created_at, id").all(workspaceId).map(view);
        },
        setState(id, from, to, at, patch) {
            const dir = q("SELECT direction FROM pairing_invites WHERE workspace_id=? AND id=?").get(workspaceId, id)?.direction;
            if (dir === undefined)
                return false;
            if (!allowed(dir, to))
                throw new Error(`pairing: no state ${to} for direction ${dir}`);
            const sets = ["state=?", "updated_at=?"];
            const args = [to, at.toISOString()];
            if (patch && "code" in patch)
                throw new Error("pairing: a code is live state only and never reaches disk");
            if (patch && "expiresAt" in patch) {
                sets.push("expires_at=?");
                args.push(patch.expiresAt ?? null);
            }
            const r = q(`UPDATE pairing_invites SET ${sets.join(", ")} WHERE workspace_id=? AND id=? AND state=?`).run(...args, workspaceId, id, from);
            return Number(r.changes) === 1;
        },
        pinned: pinnedFp,
        // First pin wins: a later, different fingerprint never replaces it. Insert and compare in one transaction, so two frames at
        // once cannot both pass a separate check.
        pin(peerName, fingerprint, at) {
            return tx(() => { insertPin(peerName, fingerprint, at); return pinnedFp(peerName) === fingerprint; });
        },
        // `confirming` to `paired` and the pin, in one transaction (the port's contract). No audit row here (lead's ruling 1).
        approved(id, peerFingerprint, at) {
            return tx(() => {
                const row = q("SELECT peer_name FROM pairing_invites WHERE workspace_id=? AND id=? AND state='confirming'").get(workspaceId, id);
                if (!row)
                    return false;
                const existing = pinnedFp(row.peer_name);
                if (existing !== undefined && existing !== peerFingerprint)
                    return false; // pinned to another key: refuse, leave `confirming`
                q("UPDATE pairing_invites SET state='paired', updated_at=? WHERE workspace_id=? AND id=?").run(at.toISOString(), workspaceId, id);
                insertPin(row.peer_name, peerFingerprint, at);
                return true;
            });
        },
        close: () => db.close(),
    };
}
