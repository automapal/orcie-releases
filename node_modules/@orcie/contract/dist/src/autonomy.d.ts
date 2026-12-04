/** Spec 06.1. "autonomous" is later: setting it is refused (400 `not_available`). Unknown stored values read as "off". */
export type AutonomyLevel = "off" | "supervised" | "autonomous";
/** PUT /api/agents/:id/autonomy, owner only, CSRF. Closed body. A real change is audited (agent.autonomy, from and to); a no-op is not. */
export interface SetAutonomyBody {
    readonly level: AutonomyLevel;
}
/**
 * The instance-wide emergency stop. While paused:
 * - every running turn is cancelled as by Stop (nothing from it is posted, typing goes off, agents show idle), within 5 s;
 * - no agent is woken: messages from the owner or members are stored and shown and stay unread for the agents; this covers DMs,
 *   rooms, threads, HR, an agent's send_message, and reminder or timed turns (a due reminder waits);
 * - it survives a restart (stored in the database).
 * On resume, every agent with unseen messages gets a turn, so nothing is lost.
 * Pause all applies to every agent, whatever its autonomy level (lead and QA, 2026-12-04; amends spec 06.2's "above off only").
 */
export interface PauseState {
    readonly paused: boolean;
    /** When it was paused; absent when not paused. */
    readonly since?: string;
}
/** Refusal codes on these routes, as `{error, code}`. */
export type AutonomyRefusal = "not_available";
export declare const AUTONOMY_LEVELS: readonly AutonomyLevel[];
