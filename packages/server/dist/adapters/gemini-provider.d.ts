import { GEMINI_PROVIDER_ID, type GeminiLoginOptions } from "./gemini-login.js";
import type { AiProvider, ContainerRuntime, CredentialStore } from "../ports.js";
export { GEMINI_PROVIDER_ID };
/** The Google address the stored sign-in belongs to, for the owner's own Settings page. Never the credential. */
export declare function geminiAccount(credentials: CredentialStore): string | undefined;
export interface GeminiProviderOptions {
    runtime: ContainerRuntime;
    credentials: CredentialStore;
    agentToken(agentId: string): string | undefined;
    fetch?: typeof fetch;
    modelAudit?(agentId: string, detail: string): void;
    modelLog?(line: string): void;
    /** Only for tests: fake hosts. */
    hosts?: GeminiLoginOptions["hosts"];
}
export declare function createGeminiProvider(opts: GeminiProviderOptions): AiProvider;
/** The web sign-in for Gemini (D103): POST /api/providers/gemini/signin gives the link, PUT …/signin {code} finishes; DELETE …/signin cancels the flow; DELETE /api/providers/gemini signs out. */
export declare function geminiProviderKeys(credentials: CredentialStore, o?: Omit<GeminiLoginOptions, "credentials">): {
    codeSignIns: () => {
        start(sessionKey: string): {
            url: string;
        };
        complete(sessionKey: string, rawCode: string): Promise<import("./gemini-login.js").GeminiSignInResult>;
        cancel(sessionKey: string): boolean;
    };
    remove: () => boolean;
    kind: () => "google" | undefined;
    account: () => string | undefined;
};
