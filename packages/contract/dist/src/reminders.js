// Reminders and promises (spec 03 sections 3-4, web-ui-parity U7), and the owner's audit log (U11).
// Agents set them with their tools; the owner sees them per agent and in Needs you, and can cancel a reminder.
// All times are UTC ISO 8601 strings; the web shows them in the owner's timezone.
export const REMINDER_LIMITS = {
    note: 500,
    /** Pending reminders per agent; a new one beyond this is refused. */
    pendingPerAgent: 50,
    /** How far ahead a reminder may be set: 1 minute to 14 days. */
    minAheadMs: 60_000,
    maxAheadMs: 14 * 24 * 3600_000,
};
export const PROMISE_LIMITS = { text: 500, openPerAgent: 100 };
export const ACTIVITY_RETENTION_DAYS = 30;
export const ACTIVITY_DETAIL_MAX_BYTES = 16 * 1024;
export const ACTIVITY_DETAIL_WITHHELD = "[withheld: vault output is never stored]";
/** D77: platform tools (names without the mcp__orcie__ prefix) whose output is never stored, only its byte count. Every vault tool. */
export const VAULT_DETAIL_WITHHELD = ["vault_list", "vault_get", "vault_fill"];
export const ACTIVITY_MAX_ROWS = 20_000;
