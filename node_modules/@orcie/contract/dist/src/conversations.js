/** Longest lastPreview, in characters. */
export const PREVIEW_MAX = 80;
/** Collapses whitespace and cuts to PREVIEW_MAX characters, ending with an ellipsis when cut. */
export function previewOf(text) {
    const flat = text.replace(/\s+/g, " ").trim();
    const chars = [...flat];
    return chars.length <= PREVIEW_MAX ? flat : chars.slice(0, PREVIEW_MAX - 1).join("").trimEnd() + "\u2026";
}
/**
 * Agent-to-agent chats are owner-only, shown in a separate "Agent chats" sidebar section,
 * and do not count toward the owner's unread total (01 section 7b).
 */
export function countsTowardOwnerUnread(kind) {
    return kind !== "agent-pair";
}
/**
 * D88a: a member's agent turns per room. Each agent a member's message would wake counts as one turn, all or nothing: a message that
 * would go over starts no turn at all (it is still stored) and is not counted. The owner is never capped.
 */
export const MEMBER_ROOM_TURNS = { max: 30, windowMs: 60 * 60 * 1000 };
/** The only notice a post may carry, word for word: a member's message was stored but woke no agent because of MEMBER_ROOM_TURNS. */
export const ROOM_LIMIT_NOTICE = "You've reached this room's limit for now. Try again later.";
/** Fields a post body may carry. Anything else is a 400. */
export const POST_MESSAGE_FIELDS = ["text", "clientMessageId", "parentSeq", "attachmentIds"];
/** Names that must never appear in a post body, kept for clear error messages and tests. */
export const FORBIDDEN_POST_FIELDS = [
    "sender", "senderId", "senderName", "senderRole", "role", "tainted", "taint", "extras", "seq", "createdAt",
];
/** Dedupe key for a send: the same sender retrying the same id in the same conversation. */
export function sendDedupeKey(senderId, conversationId, clientMessageId) {
    return JSON.stringify([senderId, conversationId, clientMessageId]);
}
