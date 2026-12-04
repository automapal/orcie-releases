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
export declare const AGENT_LIMIT_DEFAULTS: {
    readonly dailyTokens: 5000000;
    readonly dailyActions: 1000;
};
export declare const AGENT_LIMIT_BOUNDS: {
    readonly tokensMin: 1000;
    readonly tokensMax: 100000000;
    readonly actionsMin: 1;
    readonly actionsMax: 100000;
};
/**
 * GET /api/agents/:id/limits, owner only (2FA-passed session). `dailyTokens` and `dailyActions` are the owner's own values, null
 * when the default applies. Usage is for the current UTC day; `resetsAt` is the next 00:00 UTC. `overLimit` says which limit
 * stops the agent now (absent when none does).
 */
export interface AgentLimitsView {
    readonly agentId: string;
    readonly autonomy: AutonomyLevel;
    readonly paused: boolean;
    readonly pausedSince?: string;
    readonly dailyTokens: number | null;
    readonly dailyActions: number | null;
    readonly effectiveDailyTokens: number;
    readonly effectiveDailyActions: number;
    readonly usedTokens: number;
    readonly usedActions: number;
    readonly resetsAt: string;
    readonly overLimit?: "tokens" | "actions";
}
/**
 * PUT /api/agents/:id/limits, owner only, CSRF. Closed body, at least one field; each a whole number inside AGENT_LIMIT_BOUNDS, or
 * null for the default. A real change is audited once (agent.limits, from -> to); the same values again write nothing. A raised
 * limit wakes the agent where it has unread messages. 400 bad_limits; 404 for an unknown or laid-off agent.
 */
export interface SetAgentLimitsBody {
    readonly dailyTokens?: number | null;
    readonly dailyActions?: number | null;
}
export type AgentLimitsRefusal = "bad_limits";
