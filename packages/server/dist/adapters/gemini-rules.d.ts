import type { ModelRules } from "./model-proxy.js";
export declare const CODE_ASSIST = "https://cloudcode-pa.googleapis.com";
export declare function parseGeminiPath(path: string): {
    model: string;
    method: "streamGenerateContent" | "generateContent" | "countTokens";
} | undefined;
export declare const allowedGemini: (method: string, path: string) => boolean;
/** Top-level fields of a request. Not cachedContent or labels (server-side state). */
export declare const GEMINI_BODY_KEYS: readonly string[];
/** Why a request body is refused, or undefined. `hired` is the model of the agent; the path's model must be it. */
export declare function geminiBodyRefusal(hired: string, path: string, raw: ArrayBuffer): string | undefined;
/** The owner's Google sign-in as stored: the CLI's "Login with Google" account. Never leaves the server. */
export interface GoogleCredential {
    accessToken: string;
    refreshToken?: string;
    expiresAt?: number;
    projectId: string;
    email?: string;
}
export declare function parseGoogleCredential(stored: string): GoogleCredential | undefined;
/**
 * The tunnelled Gemini API call as the account's Code Assist call (what the CLI itself sends with "Login with Google"): the
 * generate call is wrapped with the model, the account's project and a prompt id; a count is wrapped with the model.
 */
export declare function wrapForCodeAssist(path: string, raw: ArrayBuffer, project: string, promptId: string): ArrayBuffer;
/** `{"response": X, "traceId": …}` -> X, per SSE `data:` line or for a whole JSON body; anything else passes through. */
export declare function unwrapCodeAssistLine(line: string): string;
/** A stream transform that unwraps each complete SSE line (or the single JSON body, buffered, when the answer is not a stream). */
export declare function unwrapCodeAssistStream(sse: boolean): TransformStream<Uint8Array, Uint8Array>;
/**
 * The Google sign-in goes only to the Code Assist host's v1internal generate and count calls, with no fallback. `base` is only for
 * tests (a fake). `promptId` makes the prompt id of a call (random in production).
 */
export declare function geminiRules(o?: {
    base?: string;
    promptId?: () => string;
}): ModelRules;
