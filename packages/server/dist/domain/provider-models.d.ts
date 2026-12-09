import { type ProviderInfo, type ProviderRefusal } from "@orcie/contract";
export type ModelRefusal = {
    error: string;
    code: ProviderRefusal;
};
/**
 * Whether `model` is one of the provider's built-in models. A provider this release doesn't ship (the test provider) has no
 * list and is not checked here; an external agent has no model of its own.
 */
export declare function checkModelFor(providerId: string, model: string, lists?: Readonly<Record<string, ProviderInfo>>): ModelRefusal | undefined;
/**
 * The models offered for a provider now: its built-in list, narrowed to the ones the signed-in account offers when that list
 * is known. Never a model outside the built-in list (only models that passed the entry tests are offered, row P). An unknown
 * account list (signed out, a failed fetch) or one sharing nothing with the built-in list leaves the built-in list as it is.
 * Nothing here resets an agent: an agent on a model its account dropped keeps it (P0b handles the provider's own refusal).
 */
export declare function offeredModels(builtIn: readonly string[], account: readonly string[] | undefined): readonly string[];
/** PROVIDERS with one provider's models replaced by what is offered now (for checkModelFor). */
export declare function listsWith(providerId: string, models: readonly string[]): Readonly<Record<string, ProviderInfo>>;
/** D100: the provider changes only with its model, from PUT /api/agents/:id/resources (P0's provider_fixed is gone). */
export declare const PROVIDER_VIA_RESOURCES: ModelRefusal;
export declare const providerNotSignedIn: (providerId: string) => ModelRefusal;
/** A body that names `providerId` at all: PATCH refuses it, PUT /resources treats it as a switch (D100); never ignored. */
export declare const touchesProvider: (raw: unknown) => boolean;
/**
 * Start-up reset (a): agents whose stored model is in another provider's built-in list (clearly the wrong provider) move to
 * their own provider's default. A model in no built-in list is left alone: the owner chose it and the provider accepted it.
 */
export declare function crossProviderModels(agents: ReadonlyArray<{
    id: string;
    providerId: string;
    model: string;
}>, lists?: Readonly<Record<string, ProviderInfo>>): Array<{
    agentId: string;
    from: string;
    to: string;
    retired?: boolean;
}>;
