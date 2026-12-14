// D120: the usage view (Settings → Usage, owners only). Who used which agent: turns, tokens and an estimated cost, per person and
// per agent, for today, 7 days and 30 days (UTC days, as the per-agent daily budgets). Counts only; no message text anywhere.
export const USAGE_RANGES = ["today", "7d", "30d"];
export const usageRangeDays = (r) => (r === "today" ? 1 : r === "7d" ? 7 : 30);
/**
 * USD per million input and output tokens, for providers billed by API key (D112 OpenRouter). Subscription sign-ins (Claude, Codex,
 * Gemini sign-in) show "included" instead. From OpenRouter's public model list on the date below; a model not listed shows no cost.
 */
export const USAGE_PRICES_DATE = "2026-12-14";
export const USAGE_PRICES = {
    openrouter: {
        "anthropic/claude-sonnet-4.5": { input: 3, output: 15 },
        "openai/gpt-5": { input: 1.25, output: 10 },
        "deepseek/deepseek-chat-v3.1": { input: 0.25, output: 0.95 },
    },
};
/** Providers whose tokens are billed per use (so a cost can be shown); every other one is a subscription sign-in. */
export const USAGE_API_KEY_PROVIDERS = ["openrouter"];
/** The cost in USD, `null` when there is no price for that model, or `"included"` for a subscription sign-in. */
export function usageCost(providerId, model, inputTokens, outputTokens) {
    if (!USAGE_API_KEY_PROVIDERS.includes(providerId))
        return "included";
    const p = USAGE_PRICES[providerId]?.[model];
    return p ? (inputTokens * p.input + outputTokens * p.output) / 1_000_000 : null;
}
