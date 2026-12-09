// C4: the room frames on the peer link. One place registers every room frame type, because the link takes one handler per type and
// `room.leave` travels both ways: a leave for a room hosted here is a guest leaving (the receiver), a leave for a mirror here is the host
// removing an agent or this Orcie (the guest hook). Everything a frame says about who sent it is ignored: the pairing it arrived on is the
// sender and the org label is that pairing's own record.
import { labelKey, parseRoomFrame } from "@orcie/contract";
import { createRoomReceiver } from "./room-receiver.js";
/** A label the strict parse accepts: NFC, no control, format or separator characters, at most 60 characters. Never empty. */
export const roomLabel = (raw, fallback = "Someone") => {
    const s = raw.normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\u115f\u1160\u3164\uffa0]/gu, "").replace(/\s+/g, " ").trim().replace(/^\p{M}+/u, "").slice(0, 60).trim();
    return s || fallback;
};
/** Message text the strict parse accepts: control characters (but not newline or tab), line and paragraph separators, BOM, tag characters and bidi embeddings or overrides removed; at most 8000 characters. */
export const roomText = (raw) => raw.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028\u2029\ufeff\u202a-\u202e\u2066-\u2069\u{e0000}-\u{e007f}]/gu, "").slice(0, 8000);
export function createRoomLink(d) {
    const receiver = createRoomReceiver({ store: d.store, peer: d.peer, audit: d.audit, now: d.now, hooks: d.host,
        answer: (peerId, r) => { d.peers.sendFrame(peerId, "room.post_result", { roomId: r.roomId, postId: r.postId, result: r.result }); } });
    const refuse = (ctx, type, reason) => d.audit("room.refused", `pairing ${ctx.peerId}: ${type} refused: ${reason}`);
    const take = (ctx, type) => {
        const p = d.peer(ctx.peerId);
        if (!p || p.state !== "active") {
            refuse(ctx, type, "pairing_not_active");
            return undefined;
        }
        const frame = parseRoomFrame(ctx.frame);
        if (!frame || frame.t !== type) {
            refuse(ctx, type, "bad_frame");
            return undefined;
        }
        return { frame: frame, org: p.name };
    };
    const send = (peerId, type, body) => d.peers.sendFrame(peerId, type, body);
    d.peers.register("room.reply", receiver.handlers["room.reply"]);
    d.peers.register("room.post", receiver.handlers["room.post"]);
    d.peers.register("room.post_result", (ctx) => {
        const got = take(ctx, "room.post_result");
        if (!got)
            return;
        if (!d.isMirror(got.frame.roomId, ctx.peerId))
            return refuse(ctx, "room.post_result", "not_a_mirror");
        d.guest.postResult({ peerId: ctx.peerId, roomId: got.frame.roomId, postId: got.frame.postId, result: got.frame.result });
    });
    d.peers.register("room.agents", receiver.handlers["room.agents"]);
    d.peers.register("room.ack", receiver.handlers["room.ack"]);
    d.peers.register("room.leave", async (ctx) => {
        const got = take(ctx, "room.leave");
        if (!got)
            return;
        if (d.isMirror(got.frame.roomId, ctx.peerId)) {
            await d.guest.ended({ peerId: ctx.peerId, org: got.org, roomId: got.frame.roomId, ...(got.frame.agentId !== undefined ? { agentId: got.frame.agentId } : {}) });
            return;
        }
        await receiver.handlers["room.leave"](ctx);
    });
    d.peers.register("room.invite", async (ctx) => {
        const got = take(ctx, "room.invite");
        if (!got)
            return;
        const f = got.frame;
        // A room already known here (hosted or mirrored) is never created again from a frame.
        if (d.isMirror(f.roomId, ctx.peerId))
            return refuse(ctx, "room.invite", "already_known");
        await d.guest.invited({ peerId: ctx.peerId, org: got.org, roomId: f.roomId, roomName: f.roomName, orgs: f.orgs });
    });
    d.peers.register("room.orgs", async (ctx) => {
        const got = take(ctx, "room.orgs");
        if (!got)
            return;
        if (!d.isMirror(got.frame.roomId, ctx.peerId))
            return refuse(ctx, "room.orgs", "not_a_mirror");
        await d.guest.orgs({ peerId: ctx.peerId, org: got.org, roomId: got.frame.roomId, orgs: got.frame.orgs });
    });
    d.peers.register("room.msg", async (ctx) => {
        const got = take(ctx, "room.msg");
        if (!got)
            return;
        const f = got.frame;
        if (!d.isMirror(f.roomId, ctx.peerId))
            return refuse(ctx, "room.msg", "not_a_mirror");
        // The host never echoes this Orcie's own posts back, and a sender claiming this Orcie's own org is a spoof (design test 15).
        if (labelKey(f.sender.org) === labelKey(d.selfOrg()))
            return refuse(ctx, "room.msg", "own_org");
        await d.guest.msg({ peerId: ctx.peerId, org: got.org, roomId: f.roomId, roomSeq: f.roomSeq, sender: f.sender, text: f.text, ...(f.parentSeq !== undefined ? { parentSeq: f.parentSeq } : {}), wake: f.wake });
    });
    return {
        receiver,
        sendOrgs: (peerId, r) => send(peerId, "room.orgs", { roomId: r.roomId, orgs: [...r.orgs] }),
        sendInvite: (peerId, r) => send(peerId, "room.invite", { roomId: r.roomId, roomName: r.roomName, orgs: [...r.orgs] }),
        sendAgents: (peerId, roomId, r) => send(peerId, "room.agents", { roomId, ...(r.add ? { add: [...r.add] } : {}), ...(r.remove ? { remove: [...r.remove] } : {}) }),
        sendLeave: (peerId, roomId, agentId) => send(peerId, "room.leave", { roomId, ...(agentId !== undefined ? { agentId } : {}) }),
        sendReply: (peerId, r) => send(peerId, "room.reply", { ...r }),
        sendMsg: (peerId, r) => send(peerId, "room.msg", { roomId: r.roomId, roomSeq: r.roomSeq, sender: { org: roomLabel(r.sender.org, "Orcie"), displayName: roomLabel(r.sender.displayName), kind: r.sender.kind }, text: roomText(r.text) || "(empty)", wake: [...r.wake], ...(r.parentSeq !== undefined ? { parentSeq: r.parentSeq } : {}) }),
        peerCut: (peerId) => receiver.peerCut(peerId),
    };
}
