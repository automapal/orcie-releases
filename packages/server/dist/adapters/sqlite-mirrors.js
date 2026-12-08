// C4 release 1, guest side: the rooms other Orcies have shared with this one ("mirrors"), and which of this Orcie's own agents
// the owner has added to each. One mirror per (pairing, host room). An ended mirror stays, read-only, and never comes back:
// a new share of the same room after an end is refused, so "left" and "removed" are final (design test 16).
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
export function openSqliteMirrors(dataDir, workspaceId) {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(join(dataDir, "orcie.db"));
    db.exec(`CREATE TABLE IF NOT EXISTS net_mirrors (
    workspace_id TEXT NOT NULL, conversation_id TEXT NOT NULL, peer_id TEXT NOT NULL, room_id TEXT NOT NULL, room_name TEXT NOT NULL,
    host_org TEXT NOT NULL, state TEXT NOT NULL, ended TEXT, created_at TEXT NOT NULL,
    PRIMARY KEY (workspace_id, conversation_id), UNIQUE (workspace_id, peer_id, room_id));
  CREATE TABLE IF NOT EXISTS net_mirror_agents (
    workspace_id TEXT NOT NULL, conversation_id TEXT NOT NULL, agent_id TEXT NOT NULL,
    PRIMARY KEY (workspace_id, conversation_id, agent_id));
  CREATE TABLE IF NOT EXISTS net_mirror_removed (
    workspace_id TEXT NOT NULL, conversation_id TEXT NOT NULL, agent_id TEXT NOT NULL,
    PRIMARY KEY (workspace_id, conversation_id, agent_id));`);
    try {
        db.exec("ALTER TABLE net_mirrors ADD COLUMN orgs TEXT NOT NULL DEFAULT '[]'");
    }
    catch { /* column already there */ }
    const row = (r) => r === undefined ? undefined : {
        conversationId: r.conversation_id, peerId: r.peer_id, roomId: r.room_id, roomName: r.room_name, hostOrg: r.host_org,
        state: r.state === "active" ? "active" : "ended", ...(r.ended ? { ended: r.ended } : {}), createdAt: r.created_at,
    };
    const w = workspaceId;
    return {
        create(m) {
            const r = db.prepare(`INSERT OR IGNORE INTO net_mirrors (workspace_id, conversation_id, peer_id, room_id, room_name, host_org, state, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'active', ?)`).run(w, m.conversationId, m.peerId, m.roomId, m.roomName, m.hostOrg, m.createdAt);
            return Number(r.changes) === 1 ? { ...m, state: "active" } : undefined;
        },
        byRoom: (peerId, roomId) => row(db.prepare("SELECT * FROM net_mirrors WHERE workspace_id = ? AND peer_id = ? AND room_id = ?").get(w, peerId, roomId)),
        byConversation: (id) => row(db.prepare("SELECT * FROM net_mirrors WHERE workspace_id = ? AND conversation_id = ?").get(w, id)),
        ofPeer: (peerId) => db.prepare("SELECT * FROM net_mirrors WHERE workspace_id = ? AND peer_id = ?").all(w, peerId).map((r) => row(r)),
        end(id, why) {
            const r = db.prepare("UPDATE net_mirrors SET state = 'ended', ended = ? WHERE workspace_id = ? AND conversation_id = ? AND state = 'active'").run(why, w, id);
            db.prepare("DELETE FROM net_mirror_agents WHERE workspace_id = ? AND conversation_id = ?").run(w, id);
            return Number(r.changes) === 1;
        },
        addAgent: (id, a) => Number(db.prepare("INSERT OR IGNORE INTO net_mirror_agents (workspace_id, conversation_id, agent_id) VALUES (?, ?, ?)").run(w, id, a).changes) === 1,
        removeAgent: (id, a) => Number(db.prepare("DELETE FROM net_mirror_agents WHERE workspace_id = ? AND conversation_id = ? AND agent_id = ?").run(w, id, a).changes) === 1,
        agents: (id) => db.prepare("SELECT agent_id FROM net_mirror_agents WHERE workspace_id = ? AND conversation_id = ? ORDER BY agent_id").all(w, id).map((r) => r.agent_id),
        markHostRemoved: (id, a) => { db.prepare("INSERT OR IGNORE INTO net_mirror_removed (workspace_id, conversation_id, agent_id) VALUES (?, ?, ?)").run(w, id, a); },
        hostRemoved: (id, a) => db.prepare("SELECT 1 FROM net_mirror_removed WHERE workspace_id = ? AND conversation_id = ? AND agent_id = ?").get(w, id, a) !== undefined,
        hasAgent: (id, a) => db.prepare("SELECT 1 FROM net_mirror_agents WHERE workspace_id = ? AND conversation_id = ? AND agent_id = ?").get(w, id, a) !== undefined,
        count: (peerId) => db.prepare("SELECT COUNT(*) AS n FROM net_mirrors WHERE workspace_id = ? AND peer_id = ? AND state = 'active'").get(w, peerId).n,
        orgs: (id) => { const r = db.prepare("SELECT orgs FROM net_mirrors WHERE workspace_id = ? AND conversation_id = ?").get(w, id); try {
            const v = JSON.parse(r?.orgs ?? "[]");
            return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
        }
        catch {
            return [];
        } },
        setOrgs: (id, orgs) => { db.prepare("UPDATE net_mirrors SET orgs = ? WHERE workspace_id = ? AND conversation_id = ?").run(JSON.stringify([...orgs]), w, id); },
        close: () => db.close(),
    };
}
