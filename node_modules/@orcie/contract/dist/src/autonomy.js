// Autonomy and Pause all (spec 06.1-06.2, web-ui-parity U8, QA's six Pause all tests in #automapal 2026-12-04).
export const AUTONOMY_LEVELS = ["off", "supervised", "autonomous"];
// Per-agent pause and daily limits (spec 06.2; legacy "Pause and daily limits"). They apply to every agent, autonomy off included
// (D42); changing autonomy never lifts a pause. Pause all is separate and also covers every agent (D41).
export const AGENT_LIMIT_DEFAULTS = { dailyTokens: 5_000_000, dailyActions: 1_000 };
export const AGENT_LIMIT_BOUNDS = { tokensMin: 1_000, tokensMax: 100_000_000, actionsMin: 1, actionsMax: 100_000 };
