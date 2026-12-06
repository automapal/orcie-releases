export interface Held {
    readonly service: string;
    readonly secret: string;
    readonly host: string | undefined;
}
export interface Decision {
    readonly allow: boolean;
    readonly reason?: string;
}
/** The host of an https URL, lower case, or undefined. Anything else (http, user-info, garbage) has none. */
export declare function httpsHost(v: unknown): string | undefined;
export interface VaultEgress {
    /** A turn fetched a secret: from now until `end(turnKey)`, the rules apply to every turn of this agent. */
    hold(agentId: string, turnKey: string, h: Held): void;
    /** The turn is over (finished, failed or stopped). */
    end(agentId: string, turnKey: string): void;
    /** Whether this turn fetched a secret (its provider session must then never be resumed). */
    heldBy(turnKey: string): boolean;
    /** Whether any in-flight turn of the agent holds a secret. */
    holding(agentId: string): boolean;
    /** The decision for one call of `tool` with `input`, for this agent now. */
    decide(agentId: string, tool: string, input: unknown): Decision;
}
export declare function createVaultEgress(): VaultEgress;
