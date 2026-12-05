// Conversation views. Spec 01 sections 1, 6 and 8.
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
