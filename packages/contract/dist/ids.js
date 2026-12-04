// Identifier rules shared by server and clients (contract decision; the spec leaves formats open).
/** Conversation, agent, file and person ids. Nothing else is accepted in a URL. */
export const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
export function isValidId(value) {
    return typeof value === "string" && ID_PATTERN.test(value);
}
/** Per-conversation message number: a positive safe integer, never reused. */
export function isValidSeq(value) {
    return typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
}
