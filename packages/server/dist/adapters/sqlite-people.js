// People (spec 04 section 1, L2.2): the owner and everyone who signed in with Google. Bound by Google's account id (sub), never
// by email.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
export const OWNER_ID = "owner";
export function openSqlitePeople(dataDir, workspaceId, now) {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(join(dataDir, "orcie.db"));
    db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS people (
      workspace_id TEXT NOT NULL, id TEXT NOT NULL, display_name TEXT NOT NULL, email TEXT NOT NULL, state TEXT NOT NULL, role TEXT NOT NULL,
      google_sub TEXT, created_at TEXT NOT NULL, last_seen_at TEXT, PRIMARY KEY (workspace_id, id));
    CREATE UNIQUE INDEX IF NOT EXISTS people_sub ON people (workspace_id, google_sub) WHERE google_sub IS NOT NULL;
    CREATE TABLE IF NOT EXISTS people_grants (
      workspace_id TEXT NOT NULL, person_id TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('room','agent')), target_id TEXT NOT NULL,
      PRIMARY KEY (workspace_id, person_id, kind, target_id));
    CREATE TABLE IF NOT EXISTS member_posts (workspace_id TEXT NOT NULL, person_id TEXT NOT NULL, at_ms INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS member_usage (workspace_id TEXT NOT NULL, person_id TEXT NOT NULL, day TEXT NOT NULL, turns INTEGER NOT NULL DEFAULT 0, tokens INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (workspace_id, person_id, day));
    CREATE TABLE IF NOT EXISTS people_denials (workspace_id TEXT NOT NULL, person_id TEXT NOT NULL, until_ms INTEGER NOT NULL, PRIMARY KEY (workspace_id, person_id));
    CREATE TABLE IF NOT EXISTS signups (workspace_id TEXT NOT NULL, client TEXT NOT NULL, at_ms INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS signups_by_client ON signups (workspace_id, client, at_ms);
    CREATE INDEX IF NOT EXISTS member_posts_by_person ON member_posts (workspace_id, person_id, at_ms);
    CREATE TABLE IF NOT EXISTS member_room_turns (workspace_id TEXT NOT NULL, person_id TEXT NOT NULL, room_id TEXT NOT NULL, at_ms INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS member_room_turns_by_person ON member_room_turns (workspace_id, person_id, room_id, at_ms);
  `);
    try {
        db.exec("ALTER TABLE people ADD COLUMN requested_at TEXT");
    }
    catch { /* already there */ }
    try {
        db.exec("ALTER TABLE people ADD COLUMN approved_at TEXT");
    }
    catch { /* already there */ }
    // People approved before this column existed get their 14 days from now, not from the past.
    db.prepare("UPDATE people SET approved_at=? WHERE workspace_id=? AND state='approved' AND role<>'owner' AND approved_at IS NULL").run(now.toISOString(), workspaceId);
    try {
        db.exec("ALTER TABLE people ADD COLUMN can_send INTEGER NOT NULL DEFAULT 0");
    }
    catch { /* already there */ }
    const q = (sql) => db.prepare(sql);
    // The owner always exists, approved; its record is never changed through the API.
    q("INSERT OR IGNORE INTO people (workspace_id, id, display_name, email, state, role, created_at) VALUES (?, ?, 'Owner', '', 'approved', 'owner', ?)").run(workspaceId, OWNER_ID, now.toISOString());
    const row = (r) => ({ id: r.id, displayName: r.display_name, email: r.email, state: r.state, role: r.role, googleSub: r.google_sub ?? null, createdAt: r.created_at, lastSeenAt: r.last_seen_at ?? null, canSend: r.can_send === 1, approvedAt: r.approved_at ?? null });
    return {
        get(id) { const r = q("SELECT * FROM people WHERE workspace_id=? AND id=?").get(workspaceId, id); return r ? row(r) : undefined; },
        bySub(sub) { const r = q("SELECT * FROM people WHERE workspace_id=? AND google_sub=?").get(workspaceId, sub); return r ? row(r) : undefined; },
        list() { return q("SELECT * FROM people WHERE workspace_id=? ORDER BY role='owner' DESC, created_at, id").all(workspaceId).map(row); },
        create(p, at) {
            const id = `p_${randomBytes(9).toString("base64url")}`;
            q("INSERT INTO people (workspace_id, id, display_name, email, state, role, google_sub, created_at) VALUES (?,?,?,?, 'pending', 'member', ?, ?)")
                .run(workspaceId, id, p.displayName, p.email, p.googleSub, at.toISOString());
            return this.get(id);
        },
        setState(id, state, at) {
            if (state === "approved")
                q("UPDATE people SET state='approved', approved_at=?, requested_at=NULL WHERE workspace_id=? AND id=? AND role<>'owner'").run(at.toISOString(), workspaceId, id);
            else
                q("UPDATE people SET state=? WHERE workspace_id=? AND id=? AND role<>'owner'").run(state, workspaceId, id);
        },
        setSub(id, sub, email) {
            q("UPDATE people SET google_sub=? WHERE workspace_id=? AND id=?").run(sub, workspaceId, id);
            if (email !== undefined)
                q("UPDATE people SET email=? WHERE workspace_id=? AND id=?").run(email, workspaceId, id);
        },
        dayUsage(id, day) { const r = q("SELECT turns, tokens FROM member_usage WHERE workspace_id=? AND person_id=? AND day=?").get(workspaceId, id, day); return { turns: r?.turns ?? 0, tokens: r?.tokens ?? 0 }; },
        addUsage(id, day, turns, tokens) {
            q("INSERT INTO member_usage (workspace_id, person_id, day, turns, tokens) VALUES (?,?,?,?,?) ON CONFLICT(workspace_id, person_id, day) DO UPDATE SET turns=turns+excluded.turns, tokens=tokens+excluded.tokens").run(workspaceId, id, day, turns, tokens);
            q("DELETE FROM member_usage WHERE workspace_id=? AND person_id=? AND day<?").run(workspaceId, id, day);
        },
        takePost(id, at, limits) {
            const now = at.getTime(), longest = Math.max(...limits.map((l) => l.windowMs));
            db.exec("BEGIN IMMEDIATE");
            try {
                q("DELETE FROM member_posts WHERE workspace_id=? AND person_id=? AND at_ms<=?").run(workspaceId, id, now - longest);
                for (const l of limits) {
                    const rows = q("SELECT at_ms FROM member_posts WHERE workspace_id=? AND person_id=? AND at_ms>? ORDER BY at_ms").all(workspaceId, id, now - l.windowMs);
                    if (rows.length >= l.max) {
                        db.exec("ROLLBACK");
                        return Math.max(1, Math.ceil((rows[rows.length - l.max].at_ms + l.windowMs - now) / 1000));
                    }
                }
                q("INSERT INTO member_posts (workspace_id, person_id, at_ms) VALUES (?,?,?)").run(workspaceId, id, now);
                db.exec("COMMIT");
                return undefined;
            }
            catch (e) {
                db.exec("ROLLBACK");
                throw e;
            }
        },
        takeRoomTurns(id, roomId, n, at, max, windowMs) {
            const now = at.getTime();
            db.exec("BEGIN IMMEDIATE");
            try {
                q("DELETE FROM member_room_turns WHERE workspace_id=? AND person_id=? AND at_ms<=?").run(workspaceId, id, now - windowMs);
                const used = Number(q("SELECT COUNT(*) AS c FROM member_room_turns WHERE workspace_id=? AND person_id=? AND room_id=? AND at_ms>?").get(workspaceId, id, roomId, now - windowMs).c);
                if (used + n > max) {
                    db.exec("ROLLBACK");
                    return false;
                }
                const ins = q("INSERT INTO member_room_turns (workspace_id, person_id, room_id, at_ms) VALUES (?,?,?,?)");
                for (let i = 0; i < n; i++)
                    ins.run(workspaceId, id, roomId, now);
                db.exec("COMMIT");
                return true;
            }
            catch (e) {
                db.exec("ROLLBACK");
                throw e;
            }
        },
        roomTurns(id, roomId, at, windowMs) {
            return Number(q("SELECT COUNT(*) AS c FROM member_room_turns WHERE workspace_id=? AND person_id=? AND room_id=? AND at_ms>?").get(workspaceId, id, roomId, at.getTime() - windowMs).c);
        },
        seen(id, at) { q("UPDATE people SET last_seen_at=? WHERE workspace_id=? AND id=?").run(at.toISOString(), workspaceId, id); },
        grants(id) {
            const rows = q("SELECT kind, target_id FROM people_grants WHERE workspace_id=? AND person_id=? ORDER BY target_id").all(workspaceId, id);
            return { rooms: rows.filter((r) => r.kind === "room").map((r) => r.target_id), agents: rows.filter((r) => r.kind === "agent").map((r) => r.target_id) };
        },
        setAccess(id, a) {
            db.exec("BEGIN IMMEDIATE");
            try {
                const n = q("UPDATE people SET role=?, can_send=? WHERE workspace_id=? AND id=? AND role<>'owner'").run(a.role, a.canSend ? 1 : 0, workspaceId, id).changes;
                if (Number(n) !== 1) {
                    db.exec("ROLLBACK");
                    return false;
                }
                q("DELETE FROM people_grants WHERE workspace_id=? AND person_id=?").run(workspaceId, id);
                const ins = q("INSERT OR IGNORE INTO people_grants (workspace_id, person_id, kind, target_id) VALUES (?,?,?,?)");
                for (const r of a.rooms)
                    ins.run(workspaceId, id, "room", r);
                for (const g of a.agents)
                    ins.run(workspaceId, id, "agent", g);
                db.exec("COMMIT");
                return true;
            }
            catch (e) {
                db.exec("ROLLBACK");
                throw e;
            }
        },
        denial(id, now) {
            const r = q("SELECT until_ms FROM people_denials WHERE workspace_id=? AND person_id=?").get(workspaceId, id);
            return r && r.until_ms > now.getTime() ? r.until_ms : undefined;
        },
        markRequested(id, at) { q("UPDATE people SET requested_at=? WHERE workspace_id=? AND id=? AND role<>'owner'").run(at.toISOString(), workspaceId, id); },
        deny(id, until) { q("INSERT OR REPLACE INTO people_denials (workspace_id, person_id, until_ms) VALUES (?,?,?)").run(workspaceId, id, until.getTime()); },
        clearDenial(id) { q("DELETE FROM people_denials WHERE workspace_id=? AND person_id=?").run(workspaceId, id); },
        pendingOpen(now) {
            return q("SELECT * FROM people WHERE workspace_id=? AND state='pending' AND role<>'owner' AND id NOT IN (SELECT person_id FROM people_denials WHERE workspace_id=? AND until_ms>?) ORDER BY created_at, id")
                .all(workspaceId, workspaceId, now.getTime()).map(row);
        },
        sweepRequests(now, pendingMaxMs) {
            const t = now.getTime();
            const old = q("SELECT id FROM people WHERE workspace_id=? AND state='pending' AND role<>'owner' AND requested_at IS NOT NULL AND requested_at<=? AND id NOT IN (SELECT person_id FROM people_denials WHERE workspace_id=? AND until_ms>?)")
                .all(workspaceId, new Date(t - pendingMaxMs).toISOString(), workspaceId, t).map((r) => r.id);
            const lapsed = q("SELECT d.person_id AS id FROM people_denials d JOIN people p ON p.workspace_id=d.workspace_id AND p.id=d.person_id WHERE d.workspace_id=? AND d.until_ms<=? AND p.state='pending' AND p.requested_at IS NOT NULL")
                .all(workspaceId, t).map((r) => r.id);
            const ids = [...new Set([...old, ...lapsed])];
            db.exec("BEGIN IMMEDIATE");
            try {
                for (const id of ids) {
                    q("DELETE FROM people_grants WHERE workspace_id=? AND person_id=?").run(workspaceId, id);
                    q("DELETE FROM people_denials WHERE workspace_id=? AND person_id=?").run(workspaceId, id);
                    q("DELETE FROM people WHERE workspace_id=? AND id=? AND state='pending' AND role<>'owner'").run(workspaceId, id);
                }
                db.exec("COMMIT");
            }
            catch (e) {
                db.exec("ROLLBACK");
                throw e;
            }
            return ids;
        },
        takeSignup(client, at, max, windowMs) {
            const now = at.getTime();
            db.exec("BEGIN IMMEDIATE");
            try {
                q("DELETE FROM signups WHERE workspace_id=? AND at_ms<=?").run(workspaceId, now - windowMs);
                const n = Number(q("SELECT COUNT(*) AS n FROM signups WHERE workspace_id=? AND client=? AND at_ms>?").get(workspaceId, client, now - windowMs).n);
                if (n >= max) {
                    db.exec("ROLLBACK");
                    return false;
                }
                q("INSERT INTO signups (workspace_id, client, at_ms) VALUES (?,?,?)").run(workspaceId, client, now);
                db.exec("COMMIT");
                return true;
            }
            catch (e) {
                db.exec("ROLLBACK");
                throw e;
            }
        },
        close() { db.close(); },
    };
}
