export declare const USAGE_RANGES: readonly ["today", "7d", "30d"];
export type UsageRange = (typeof USAGE_RANGES)[number];
export declare const usageRangeDays: (r: UsageRange) => number;
/**
 * USD per million input and output tokens, for providers billed by API key (D112 OpenRouter). Subscription sign-ins (Claude, Codex,
 * Gemini sign-in) show "included" instead. From OpenRouter's public model list on the date below; a model not listed shows no cost.
 */
export declare const USAGE_PRICES_DATE = "2026-12-14";
export declare const USAGE_PRICES: Readonly<Record<string, Readonly<Record<string, {
    readonly input: number;
    readonly output: number;
}>>>>;
/** Providers whose tokens are billed per use (so a cost can be shown); every other one is a subscription sign-in. */
export declare const USAGE_API_KEY_PROVIDERS: readonly string[];
/** The cost in USD, `null` when there is no price for that model, or `"included"` for a subscription sign-in. */
export declare function usageCost(providerId: string, model: string, inputTokens: number, outputTokens: number): number | null | "included";
/** One row of the person or agent table, or one (person, agent) pair. */
export interface UsageLineView {
    /** A person's id, `system` (Agents and reminders) or `guest:<org>`; an agent's id in `agents`. */
    readonly key: string;
    readonly name: string;
    readonly turns: number;
    readonly inputTokens: number;
    readonly outputTokens: number;
    /** Turns whose tokens are estimates (characters / 4): the page marks the tokens "est." when this is above 0. */
    readonly estTurns: number;
    /** USD; `null` when part of it has no price; absent when everything is "included" (subscriptions). */
    readonly costUsd?: number | null;
    /** True when some of it is a subscription sign-in (shown as "included"). */
    readonly included?: boolean;
}
export interface UsagePairView {
    readonly person: string;
    readonly agent: string;
    readonly turns: number;
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly estTurns: number;
    readonly costUsd?: number | null;
    readonly included?: boolean;
}
/** GET /api/usage?range=today|7d|30d (owner). `since` is the first day counted per person (YYYY-MM-DD), absent when none yet. */
export interface UsageView {
    readonly range: UsageRange;
    readonly since?: string;
    readonly people: readonly UsageLineView[];
    readonly agents: readonly UsageLineView[];
    readonly pairs: readonly UsagePairView[];
    readonly pricesDate: string;
}
