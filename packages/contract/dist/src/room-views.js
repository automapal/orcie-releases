// C4 release 1 (D81, owner's "minimal C4 over today's pairing"): what the web sees of a network room, and the owner's routes that
// drive it. The frames themselves are room-frames.ts (orcie-backend-dev's); these routes only call the frame senders.
//
// Host (the Orcie whose room it is), owner only, 2FA + CSRF like every owner write:
//   POST   /api/conversations/:id/peers                        {peerId}  share the room with a paired Orcie: sends room.invite
//   DELETE /api/conversations/:id/peers/:peerId                          take that Orcie out of this room: room.leave (no agentId)
//   DELETE /api/conversations/:id/remote-members/:peerId/:agentId        take one of its agents out: room.leave {agentId}; final
// Guest (the Orcie it was shared with), owner only, 2FA + CSRF:
//   POST   /api/conversations/:id/mirror/agents                {agentId} add one of the guest's own agents: room.agents {add}
//   DELETE /api/conversations/:id/mirror/agents/:agentId                 take it out again: room.agents {remove}
//   POST   /api/conversations/:id/mirror/leave                 {}        leave the room: room.leave (no agentId); final
//
// Refusals: 404 for anything a member or viewer asks, for a conversation that isn't a room (host) or a mirror (guest), for a peer
// that isn't an active pairing, and for an agent that isn't the caller's own (guest) or isn't in the room (host): the same 404 in
// every case, so nothing tells whether a room, peer or agent exists. 400 for a bad body. 409 with a RoomRouteRefusal code otherwise.
//
// A shared room arriving on the guest is also a Needs-you item: a platform `fyi` request (requests.ts) titled
// "Shared room from <host org>", with `conversationId` set to the mirror. There is no Approve step: adding an
// agent is the guest owner's consent, and Leave is always there.
const ID = /^[A-Za-z0-9_-]{1,100}$/;
const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const exactly = (v, keys) => Object.keys(v).length === keys.length && keys.every((k) => k in v);
/** Strict body checks: exactly these keys, ids in the contract's id alphabet. Anything else is a 400. */
export function parseSharePeerBody(v) {
    return isObj(v) && exactly(v, ["peerId"]) && typeof v["peerId"] === "string" && ID.test(v["peerId"]) ? { peerId: v["peerId"] } : undefined;
}
export function parseMirrorAddAgentBody(v) {
    return isObj(v) && exactly(v, ["agentId"]) && typeof v["agentId"] === "string" && ID.test(v["agentId"]) ? { agentId: v["agentId"] } : undefined;
}
export function parseMirrorLeaveBody(v) {
    return isObj(v) && Object.keys(v).length === 0 ? {} : undefined;
}
