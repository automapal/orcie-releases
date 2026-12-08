// D94: the owner's security notices (Needs you): today only `access.unusual_device`. Plain rows; the payload is stored as JSON
// and only fixed fields come back out.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
export function openSqliteNotices(dataDir, workspaceId) {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(join(dataDir, "orcie.db"));
    db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS notices (id INTEGER PRIMARY KEY AUTOINCREMENT, workspace_id TEXT NOT NULL, type TEXT NOT NULL, payload TEXT NOT NULL,
      created TEXT NOT NULL, dismissed INTEGER NOT NULL DEFAULT 0);
  `);
    const view = (r) => {
        const p = JSON.parse(r.payload);
        return { id: Number(r.id), type: "access.unusual_device", action: p["action"], ...(typeof p["room"] === "string" ? { room: p["room"] } : {}), ...(typeof p["roomId"] === "string" ? { roomId: p["roomId"] } : {}), ...(typeof p["person"] === "string" ? { person: p["person"] } : {}), ...(typeof p["name"] === "string" ? { name: p["name"] } : {}), device: String(p["device"] ?? ""), ...(typeof p["deviceId"] === "string" ? { deviceId: p["deviceId"] } : {}), createdAt: r.created };
    };
    return {
        add(n, at) {
            const payload = JSON.stringify({ action: n.action, ...(n.room !== undefined ? { room: n.room } : {}), ...(n.roomId !== undefined ? { roomId: n.roomId } : {}), ...(n.person !== undefined ? { person: n.person } : {}), device: n.device, ...(n.deviceId !== undefined ? { deviceId: n.deviceId } : {}) });
            const r = db.prepare("INSERT INTO notices (workspace_id, type, payload, created) VALUES (?,?,?,?)").run(workspaceId, n.type, payload, at.toISOString());
            return view({ id: Number(r.lastInsertRowid), type: n.type, payload, created: at.toISOString() });
        },
        open: () => db.prepare("SELECT id, type, payload, created FROM notices WHERE workspace_id=? AND dismissed=0 ORDER BY id DESC LIMIT 200").all(workspaceId).map(view),
        dismiss: (id) => Number(db.prepare("UPDATE notices SET dismissed=1 WHERE workspace_id=? AND id=? AND dismissed=0").run(workspaceId, id).changes) === 1,
        close: () => db.close(),
    };
}
