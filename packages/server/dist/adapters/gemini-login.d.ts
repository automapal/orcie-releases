import type { CredentialStore } from "../ports.js";
export declare const GEMINI_PROVIDER_ID = "gemini";
export interface GeminiLoginOptions {
    credentials: CredentialStore;
    fetch?: typeof fetch;
    now?(): number;
    hosts?: {
        auth?: string;
        token?: string;
        userinfo?: string;
        codeAssist?: string;
    };
}
/** The project the account's Code Assist calls are made under (loadCodeAssist, onboarding the free tier when the account is new). */
export declare function resolveProject(f: typeof fetch, accessToken: string, base?: string): Promise<string | undefined>;
export type GeminiSignInResult = {
    ok: true;
    email?: string;
} | {
    ok: false;
    code: "no_flow" | "bad_code" | "exchange_failed" | "no_project";
};
/** Start and finish the paste-a-code sign-in. One flow per session key (the owner's browser session); a flow lasts ten minutes. */
export declare function createGeminiSignIns(o: GeminiLoginOptions): {
    /** The link the owner opens. Starting again replaces the session's earlier flow. */
    start(sessionKey: string): {
        url: string;
    };
    complete(sessionKey: string, rawCode: string): Promise<GeminiSignInResult>;
    cancel(sessionKey: string): boolean;
};
export type GeminiSignIns = ReturnType<typeof createGeminiSignIns>;
/** The stored credential, its access token refreshed when it is about to end. Undefined when signed out or when the refresh is refused (sign in again). */
export declare function freshGoogleCredential(credentials: CredentialStore, o?: Pick<GeminiLoginOptions, "fetch" | "now" | "hosts">): Promise<string | undefined>;
