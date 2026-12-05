/** A reminder an agent set for itself. When due, a system line goes into the agent's DM and the agent is woken with the note. */
export interface ReminderView {
    readonly id: string;
    readonly agentId: string;
    /** What the agent wrote; plain text, 1 to REMINDER_LIMITS.note characters. */
    readonly note: string;
    readonly dueAt: string;
    readonly createdAt: string;
    /** "pending" until it fires or is cancelled. */
    readonly state: "pending" | "fired" | "cancelled";
    /** Set when fired or cancelled. */
    readonly endedAt?: string;
}
/** A commitment an agent made (spec 03.3). Open promises are in the agent's memory block until done or cancelled. */
export interface PromiseView {
    readonly id: string;
    readonly agentId: string;
    /** 1 to PROMISE_LIMITS.text characters. */
    readonly text: string;
    /** Absent when the agent gave no due date. */
    readonly dueAt?: string;
    readonly createdAt: string;
    readonly state: "open" | "done" | "cancelled";
    readonly endedAt?: string;
    /** True when open and dueAt is at or before the server's now (for Needs you). */
    readonly overdue: boolean;
}
/**
 * GET /api/reminders, owner only. Query: `agentId` (optional, one agent), `state` ("pending" default, or "all").
 * Pending ones sorted by dueAt, soonest first; with "all", newest first, at most 500.
 */
export interface ReminderListBody {
    readonly reminders: readonly ReminderView[];
}
/**
 * GET /api/promises, owner only. Query: `agentId` (optional), `state` ("open" default, or "all").
 * Open ones sorted by dueAt (those without a due date last); with "all", newest first, at most 500.
 */
export interface PromiseListBody {
    readonly promises: readonly PromiseView[];
}
export declare const REMINDER_LIMITS: {
    readonly note: 500;
    /** Pending reminders per agent; a new one beyond this is refused. */
    readonly pendingPerAgent: 50;
    /** How far ahead a reminder may be set: 1 minute to 14 days. */
    readonly minAheadMs: 60000;
    readonly maxAheadMs: number;
};
export declare const PROMISE_LIMITS: {
    readonly text: 500;
    readonly openPerAgent: 100;
};
/** One audit log line (spec 04). `detail` is a plain reason, never a secret or message text. */
export interface AuditEntry {
    /** Increasing; use as `before` to page back. */
    readonly id: number;
    readonly at: string;
    /** Short dotted name, for example "tool.refused" or "agent.laid_off". */
    readonly kind: string;
    readonly agentId?: string;
    readonly conversationId?: string;
    readonly detail: string;
}
/**
 * GET /api/audit, owner only (U11). Query: `limit` 1 to 500 (default 100), `before` (an entry id, for the next page),
 * `kind` (optional exact kind or prefix ending in ".", for example "vault."). Newest first.
 */
export interface AuditListBody {
    readonly entries: readonly AuditEntry[];
}
/**
 * One line of the activity feed (U11): a tool call an agent made, with the same summary as the live `activity` event (web-ui
 * design §6 and §8.3). The summary is built server-side from the tool name and an allow-listed argument; it never holds tool
 * output, message text, notes or vault values. `ok` and `endedAt` are absent while the call runs, or if the turn was cut off.
 */
export interface ActivityEntry {
    /** Increasing; use as `before` to page back. */
    readonly id: number;
    readonly agentId: string;
    readonly conversationId: string;
    readonly tool: string;
    readonly summary: string;
    readonly startedAt: string;
    readonly endedAt?: string;
    readonly ok?: boolean;
    /** Why a failed call failed, when known: a code, never the tool's own output. */
    readonly reason?: import("./events.js").ActivityEndReason;
    /** The `seq` of the reply the call's turn posted in `conversationId`; absent if the turn posted nothing (yet). */
    readonly replySeq?: number;
}
/**
 * GET /api/activity, owner only (U11). Query: `limit` 1 to 500 (default 100), `before` (an entry id, for the next page),
 * `agentId`, `conversationId` and `replySeq` (optional filters; `replySeq` needs `conversationId`, and gives the calls behind one
 * reply). Newest first. The feed keeps 30 days and at most 20,000 lines.
 */
export interface ActivityListBody {
    readonly entries: readonly ActivityEntry[];
}
export declare const ACTIVITY_RETENTION_DAYS = 30;
export declare const ACTIVITY_MAX_ROWS = 20000;
