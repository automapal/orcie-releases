// C0 (D40): what the instance keeps about the Automapal cloud, in SQLite so it survives a restart: its registration (instance
// id), the last root-verified signing-key list with the highest version accepted (no rollback), and the assertion ids already
// used (single use until they expire).
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
export function openSqliteCloud(dataDir) {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(join(dataDir, "orcie.db"));
    db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS cloud_state (k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS cloud_jti (jti TEXT PRIMARY KEY, exp INTEGER NOT NULL);
  `);
    const get = (k) => db.prepare("SELECT v FROM cloud_state WHERE k = ?").get(k)?.v;
    const put = (k, v) => db.prepare("INSERT INTO cloud_state (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").run(k, v);
    const del = (k) => db.prepare("DELETE FROM cloud_state WHERE k = ?").run(k);
    return {
        registration() {
            const id = get("instance_id"), at = get("registered_at");
            return id && at ? { instanceId: id, registeredAt: at } : undefined;
        },
        setRegistration(r) {
            if (!r) {
                del("instance_id");
                del("registered_at");
                return;
            }
            put("instance_id", r.instanceId);
            put("registered_at", r.registeredAt);
        },
        keyList() {
            const t = get("key_list"), v = get("key_list_version");
            return t && v ? { version: Number(v), token: t } : undefined;
        },
        highestVersion: () => Number(get("key_list_highest") ?? "0"),
        setKeyList(l) {
            db.exec("BEGIN IMMEDIATE");
            try {
                const high = Number(get("key_list_highest") ?? "0");
                if (l.version < high)
                    throw new Error("a key list older than one already accepted");
                put("key_list", l.token);
                put("key_list_version", String(l.version));
                put("key_list_highest", String(l.version));
                db.exec("COMMIT");
            }
            catch (e) {
                db.exec("ROLLBACK");
                throw e;
            }
        },
        useJti(jti, expS, nowS) {
            db.prepare("DELETE FROM cloud_jti WHERE exp <= ?").run(nowS);
            return Number(db.prepare("INSERT OR IGNORE INTO cloud_jti (jti, exp) VALUES (?, ?)").run(jti, expS).changes) === 1;
        },
        nameState() {
            try {
                const v = JSON.parse(get("c1_name") ?? "{}");
                return typeof v === "object" && v !== null ? v : {};
            }
            catch {
                return {};
            }
        },
        setNameState(n) { put("c1_name", JSON.stringify(n)); },
        pendingDelete() { const v = get("pending_delete"); return v !== undefined && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : undefined; },
        setPendingDelete(id) { if (id === undefined)
            del("pending_delete");
        else
            put("pending_delete", id); },
        close: () => db.close(),
    };
}
