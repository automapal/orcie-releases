import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
/** Browser sign-ins kept in the database, so they survive a restart (`./orcie down` then `up`). */
export function openSqliteWebSessions(dataDir, workspaceId) {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(join(dataDir, "orcie.db"));
    db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS web_sessions (
      workspace_id TEXT NOT NULL, key_hash TEXT NOT NULL, csrf TEXT NOT NULL, created INTEGER NOT NULL, last INTEGER NOT NULL,
      PRIMARY KEY (workspace_id, key_hash));
  `);
    const q = (sql) => db.prepare(sql);
    return {
        get(keyHash) {
            const r = q("SELECT csrf, created, last FROM web_sessions WHERE workspace_id=? AND key_hash=?").get(workspaceId, keyHash);
            return r && { csrf: r.csrf, created: Number(r.created), last: Number(r.last) };
        },
        add(keyHash, s, max) {
            q("INSERT OR REPLACE INTO web_sessions (workspace_id, key_hash, csrf, created, last) VALUES (?,?,?,?,?)").run(workspaceId, keyHash, s.csrf, s.created, s.last);
            q(`DELETE FROM web_sessions WHERE workspace_id=? AND key_hash NOT IN
           (SELECT key_hash FROM web_sessions WHERE workspace_id=? ORDER BY created DESC, rowid DESC LIMIT ?)`).run(workspaceId, workspaceId, Math.max(1, max));
        },
        touch(keyHash, last) { q("UPDATE web_sessions SET last=MAX(last, ?) WHERE workspace_id=? AND key_hash=?").run(last, workspaceId, keyHash); },
        delete(keyHash) { q("DELETE FROM web_sessions WHERE workspace_id=? AND key_hash=?").run(workspaceId, keyHash); },
        purge(now, idleMs, maxMs) { q("DELETE FROM web_sessions WHERE workspace_id=? AND (? - last > ? OR ? - created > ?)").run(workspaceId, now, idleMs, now, maxMs); },
        close() { db.close(); },
    };
}
