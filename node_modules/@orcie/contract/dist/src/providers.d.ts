export interface ProviderInfo {
    /** Shown in the hire wizard and on the agent. */
    readonly name: string;
    /** Built into this release; the first is the default. */
    readonly models: readonly string[];
}
/** The providers this release ships, by id. P1 adds openai, P2 grok. */
export declare const PROVIDERS: Readonly<Record<string, ProviderInfo>>;
export declare const defaultModel: (providerId: string) => string | undefined;
export interface ProviderModelsView {
    readonly id: string;
    readonly name: string;
    /** The owner has signed in to it on this server: only these can be chosen when hiring. */
    readonly signedIn: boolean;
    readonly models: readonly string[];
    readonly defaultModel: string;
}
export type ProviderRefusal = "model_not_for_provider" | "provider_fixed" | "provider_not_signed_in";
