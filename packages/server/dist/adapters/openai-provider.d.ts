import { type OpenAICredential } from "./openai-rules.js";
import type { AiProvider, ContainerRuntime, CredentialStore } from "../ports.js";
export declare const OPENAI_PROVIDER_ID = "openai";
export type SaveKeyResult = {
    ok: true;
} | {
    ok: false;
    code: "bad_key" | "provider_unreachable";
};
/**
 * Checks an API key with one free call (GET /v1/models) and stores it only if OpenAI accepts it. The key is never logged,
 * returned or put in an error; redirects are not followed.
 */
export declare function saveOpenAIKey(credentials: CredentialStore, key: unknown, doFetch?: typeof fetch, base?: string): Promise<SaveKeyResult>;
/** How the stored OpenAI sign-in was made, for GET /api/providers. Never the credential. */
export declare function openaiKind(credentials: CredentialStore): OpenAICredential["kind"] | undefined;
export interface OpenAIProviderOptions {
    runtime: ContainerRuntime;
    credentials: CredentialStore;
    agentToken(agentId: string): string | undefined;
    fetch?: typeof fetch;
    /** Setup's sign-in: asks the owner to paste an API key (never echoed or logged). */
    askKey?(): Promise<string | undefined>;
    modelAudit?(agentId: string, detail: string): void;
    /** Only for tests: fake hosts. */
    modelUpstream?: {
        api?: string;
        chatgpt?: string;
    };
    /** The ChatGPT-login route. Off by default (lead, 2026-12-05; request #7). */
    allowChatGPT?: boolean;
}
export declare function createOpenAIProvider(opts: OpenAIProviderOptions): AiProvider;
/** The web sign-in for OpenAI (PUT/DELETE /api/providers/openai): API keys only. */
export declare function openaiProviderKeys(credentials: CredentialStore, doFetch?: typeof fetch, base?: string): {
    save: (apiKey: unknown) => Promise<SaveKeyResult>;
    remove: () => boolean;
    kind: () => "api_key" | "chatgpt" | undefined;
};
