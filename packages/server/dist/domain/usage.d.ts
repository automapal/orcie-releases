import { type UsageRange, type UsageView } from "@orcie/contract";
export declare const USAGE_SYSTEM = "system";
export declare const USAGE_KEEP_DAYS = 31;
/** D114's host agents' provider id; their model tunnel goes to Claude. */
export declare const USAGE_HOST_PROVIDER = "host";
export interface UsageLine {
    readonly senderId: string;
    readonly senderRole: "owner" | "member" | "agent" | "system";
    readonly senderOrg?: string;
}
/** `providerId` and `model` are the agent's when the turn ran, so each row is priced by its own model (lead on d43bb5eb); "" on a
 * row counted before the model was kept, priced by the agent's model now. */
export interface UsageRow {
    readonly day: string;
    readonly personKey: string;
    readonly agentId: string;
    readonly providerId: string;
    readonly model: string;
    readonly turns: number;
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly estTurns: number;
}
export interface UsageStore {
    add(r: UsageRow): void;
    /** Rows from `fromDay` (inclusive, YYYY-MM-DD) on. */
    rows(fromDay: string): UsageRow[];
    /** The first day any row was counted, if any. */
    firstDay(): string | undefined;
    prune(beforeDay: string): void;
    /** A person's name as last seen, so a removed person keeps their rows under it. */
    setName(personKey: string, name: string): void;
    names(): ReadonlyMap<string, string>;
}
export interface UsageCounter {
    /** Who this batch, in `conversationId`, counts to (see above). */
    payer(conversationId: string, lines: readonly UsageLine[]): string;
    /** A turn of `agentId` in `conversationId`, counted to `payer`, has started: its reply there counts the same. */
    started(agentId: string, conversationId: string, payer: string): void;
    /** That turn ended. */
    ended(agentId: string, conversationId: string): void;
    /** The agent posted in `conversationId` outside its own reply (a tool's message): the line counts to the turn behind it. */
    posted(agentId: string, conversationId: string): void;
    /** End of a turn: `turn` false for a retry of a turn already counted. Tokens are what this attempt used. */
    count(c: {
        agentId: string;
        providerId: string;
        model: string;
        payer: string;
        inputTokens: number;
        outputTokens: number;
        estimated: boolean;
        turn: boolean;
    }): void;
}
/** `personKey` maps a line's sender id to a person key (the first owner's lines carry "owner"). */
export declare function createUsageCounter(d: {
    store: UsageStore;
    now: () => Date;
    personKey: (senderId: string) => string;
    personName?: (personKey: string) => string | undefined;
}): UsageCounter;
/** The first day of a range ending today (UTC). */
export declare const usageFromDay: (range: UsageRange, now: Date) => string;
/** A person key's name: Agents and reminders, Guests from <org>, the person's current or last-seen name. */
export declare function usagePersonName(key: string, current: (key: string) => string | undefined, lastSeen: ReadonlyMap<string, string>): string;
/**
 * The page's view: rows summed per person, per agent and per pair, most turns first. Each row is priced by the provider and model
 * it ran on (a row from before that was kept: the agent's now); a subscription is "included", a model with no price makes the
 * cost null.
 */
export declare function usageView(range: UsageRange, rows: readonly UsageRow[], since: string | undefined, agent: (id: string) => {
    name: string;
    providerId: string;
    model: string;
} | undefined, person: (key: string) => string): UsageView;
