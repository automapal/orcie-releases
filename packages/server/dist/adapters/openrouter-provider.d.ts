import type { AiProvider, ContainerRuntime, CredentialStore } from "../ports.js";
export declare const OPENROUTER_PROVIDER_ID = "openrouter";
export declare const OPENROUTER_KEY_HINT = "paste an OpenRouter API key (it starts with sk-or-v1-)";
/** The pasted key with ASCII whitespace removed, if it is one; undefined otherwise. Never echoed. */
export declare const cleanOpenRouterKey: (raw: string) => string | undefined;
export interface OpenRouterProviderOptions {
    runtime: ContainerRuntime;
    credentials: CredentialStore;
    agentToken(agentId: string): string | undefined;
    fetch?: typeof fetch;
    modelAudit?(agentId: string, detail: string): void;
    modelLog?(line: string): void;
    /** Only for tests: a fake OpenRouter host. */
    modelUpstream?: string;
}
export declare function createOpenRouterProvider(opts: OpenRouterProviderOptions): AiProvider;
/** The web sign-in for OpenRouter: PUT /api/providers/openrouter {token} stores a key (the field keeps Claude's name), DELETE signs out. */
export declare function openrouterProviderKeys(credentials: CredentialStore): {
    check: (raw: string) => string | undefined;
    hint: string;
    paste: (key: string) => void;
    remove: () => boolean;
    kind: () => undefined;
};
