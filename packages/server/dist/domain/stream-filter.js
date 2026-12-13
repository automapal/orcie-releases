import { noticeVisibleToMembers, OWNER_ONLY_EVENT_TYPES } from "@orcie/contract";
export const OWNER_VIEWER = { role: "owner" };
/**
 * A message as this viewer may see it: `tainted` is for the owner only (MessageView, spec 04 section 5), and an owner-only
 * notice code becomes `agent-unavailable` (events.ts, noticeVisibleToMembers), and a notice's agent id is dropped.
 */
export function messageForViewer(viewer, m) {
    const nm = viewer.named && typeof m.senderRole === "string" ? viewer.named(m) : undefined;
    if (nm !== undefined && nm !== m.senderName)
        m = { ...m, senderName: nm };
    if (viewer.role === "owner")
        return m;
    const { tainted: _drop, noticeAgentId: _agent, ...rest } = m;
    return (rest.noticeCode !== undefined && !noticeVisibleToMembers(rest.noticeCode) ? { ...rest, noticeCode: "agent-unavailable" } : rest);
}
/** The event as written to this viewer's stream, or undefined when canSend refuses it. */
export function eventForViewer(viewer, event) {
    if (!canSend(viewer, event))
        return undefined;
    if (viewer.role === "owner") {
        const om = event["message"];
        return event["type"] === "message" && viewer.named && typeof om === "object" && om !== null ? { ...event, message: messageForViewer(viewer, om) } : event; // D115: old owner lines show the current name here too
    }
    // `unread` is the owner's own read state: a member's copy of a conversation event carries 0, as their lists and rooms do.
    if (event["type"] === "conversation")
        return "unread" in event ? { ...event, unread: 0 } : event;
    if (event["type"] !== "message")
        return event;
    const m = event["message"];
    return typeof m === "object" && m !== null ? { ...event, message: messageForViewer(viewer, m) } : event;
}
const str = (v) => (typeof v === "string" ? v : undefined);
/** Every conversation id an event names (message, conversation, typing, agent events and where an agent works). */
function eventConversations(event) {
    const out = [];
    const m = event["message"];
    if (typeof m === "object" && m !== null) {
        const c = str(m["conversationId"]);
        if (c)
            out.push(c);
    }
    const c = str(event["conversationId"]);
    if (c)
        out.push(c);
    const w = event["workingIn"];
    if (Array.isArray(w))
        for (const x of w)
            if (typeof x === "string")
                out.push(x);
    return out;
}
/**
 * The one decision, used on the live path and on replay alike: may this event go to this viewer? Default deny for members:
 * a type this function does not know is not sent to them.
 */
export function canSend(viewer, event) {
    const type = str(event["type"]);
    if (type === undefined)
        return false;
    if (viewer.role === "owner")
        return !viewer.hides || !eventConversations(event).some((c) => viewer.hides(c));
    if (OWNER_ONLY_EVENT_TYPES.includes(type))
        return false;
    switch (type) {
        case "message": {
            const m = event["message"];
            const cid = typeof m === "object" && m !== null ? str(m["conversationId"]) : undefined;
            return cid !== undefined && viewer.canSeeConversation(cid);
        }
        case "conversation": {
            const cid = str(event["conversationId"]);
            return cid !== undefined && viewer.canSeeConversation(cid);
        }
        case "typing": {
            const cid = str(event["conversationId"]), aid = str(event["agentId"]);
            return cid !== undefined && aid !== undefined && viewer.canSeeConversation(cid) && viewer.sharesAgent(aid);
        }
        case "agent": {
            const aid = str(event["agentId"]);
            if (aid === undefined || !viewer.sharesAgent(aid))
                return false;
            // A conversation they cannot see must not be named. Until members get their own trimmed copy, any such id withholds the event.
            const cid = event["conversationId"];
            if (cid !== undefined && (typeof cid !== "string" || !viewer.canSeeConversation(cid)))
                return false;
            const where = event["workingIn"];
            if (where === undefined)
                return true;
            return Array.isArray(where) && where.every((c) => typeof c === "string" && viewer.canSeeConversation(c));
        }
        case "session-revoked":
        case "resync":
            return true; // only ever written to the stream it concerns
        default:
            return false;
    }
}
