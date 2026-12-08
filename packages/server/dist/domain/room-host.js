// C4 release 1, host side (the lead's flow, Dec 7): the owner shares one of their rooms with a paired Orcie, and can take that Orcie,
// or any one of its agents, out again. The other Orcie adds its own agents (room-receiver.ts checks those frames). A removal is final.
// The routes in server.ts call these after their owner, 2FA and CSRF checks; every refusal that could tell whether a room, pairing or
// agent exists is the same 404.
import { ROOM_LIMITS } from "@orcie/contract";
import { ORG_REF } from "../adapters/sqlite-netrooms.js";
/** Long enough that a share the other owner has answered never lapses (the 7-day TTL is for one nobody answered). */
const ACCEPTED_MS = 100 * 365 * 24 * 60 * 60_000;
const NOT_FOUND = { ok: false, status: 404, code: "not_found" };
const refusal = (code) => ({ ok: false, status: 409, code });
export function createRoomHost(d) {
    const activePeer = (id) => { const p = d.peer(id); return p && p.state === "active" ? p : undefined; };
    return {
        share(conversationId, peerId) {
            const room = d.room(conversationId);
            const p = activePeer(peerId);
            if (!room || !p)
                return NOT_FOUND;
            if (room.archived)
                return refusal("archived");
            const now = d.now();
            if (d.store.hasLeft(conversationId, peerId, ORG_REF))
                return refusal("already_shared");
            if (d.store.sharedWith(conversationId, now).includes(peerId))
                return refusal("already_shared");
            if (d.store.sharedWith(conversationId, now).length >= ROOM_LIMITS.orgsMax)
                return refusal("limit");
            const orgs = d.store.sharedWith(conversationId, now).map((id) => d.peer(id)?.name).filter((n) => !!n).slice(0, ROOM_LIMITS.orgsMax);
            // Tell the other Orcie first: if it can't be told, nothing is recorded.
            if (!d.send(peerId, "room.invite", { roomId: conversationId, roomName: room.name.slice(0, ROOM_LIMITS.nameMax), orgs }))
                return refusal("peer_unreachable");
            d.store.addInvite({ roomId: conversationId, peerId, agentRef: ORG_REF, delivery: "all", createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + ROOM_LIMITS.inviteTtlMs).toISOString() });
            d.audit("room.shared", `room ${conversationId} shared with pairing ${peerId}`);
            // Step 33: every Orcie already in the room is told, before the new one's first line, that one more org can read it all.
            const existing = d.store.sharedWith(conversationId, now).filter((id) => id !== peerId);
            if (existing.length) {
                const all = d.store.sharedWith(conversationId, now);
                for (const id of existing) {
                    const others = all.filter((o) => o !== id).map((o) => d.peer(o)?.name).filter((n) => !!n).slice(0, ROOM_LIMITS.orgsMax);
                    d.send(id, "room.orgs", { roomId: conversationId, orgs: others });
                }
            }
            return { ok: true };
        },
        removePeer(conversationId, peerId) {
            if (!d.room(conversationId))
                return NOT_FOUND;
            const now = d.now();
            const shared = d.store.sharedWith(conversationId, now).includes(peerId) || d.store.members(conversationId).some((m) => m.peerId === peerId);
            if (!shared)
                return NOT_FOUND;
            // Final here at once, whether or not the other Orcie hears it now: every later frame of it for this room is refused.
            d.store.leaveOrg(conversationId, peerId, now);
            d.send(peerId, "room.leave", { roomId: conversationId });
            d.audit("room.peer_removed", `room ${conversationId}: pairing ${peerId} removed`);
            return { ok: true };
        },
        removeAgent(conversationId, peerId, agentId) {
            if (!d.room(conversationId) || !d.store.member(conversationId, peerId, agentId))
                return NOT_FOUND;
            d.store.leave(conversationId, peerId, agentId, d.now());
            d.send(peerId, "room.leave", { roomId: conversationId, agentId });
            d.audit("room.agent_removed", `room ${conversationId}: an agent of pairing ${peerId} removed`);
            return { ok: true };
        },
        accepted(conversationId, peerId) {
            const now = d.now();
            if (!d.store.invite(conversationId, peerId, ORG_REF, now))
                return;
            d.store.addInvite({ roomId: conversationId, peerId, agentRef: ORG_REF, delivery: "all", createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + ACCEPTED_MS).toISOString() });
        },
        view(conversationId) {
            const now = d.now();
            const org = (id) => d.peer(id)?.name ?? "Unnamed instance";
            return {
                sharedWith: d.store.sharedWith(conversationId, now).map((peerId) => ({ peerId, org: org(peerId) })),
                remoteMembers: d.store.members(conversationId).map((m) => ({ peerId: m.peerId, agentId: m.agentRef, name: m.name, org: org(m.peerId) })),
            };
        },
    };
}
