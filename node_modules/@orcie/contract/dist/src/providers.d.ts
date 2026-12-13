export interface ProviderInfo {
    /** Shown in the hire wizard and on the agent. */
    readonly name: string;
    /** Built into this release; the first is the default. */
    readonly models: readonly string[];
    /** Models this provider used to offer and now refuses; agents still on one move to the default at start-up. */
    readonly retired?: readonly string[];
    /** The account's own list is the list (OpenRouter: hundreds of models), not a narrowing of `models`; `models` are then the default and the fallback when the list can't be read. */
    readonly accountList?: boolean;
}
/**
 * The providers this release ships, by id. P2 adds grok. OpenAI (P1) runs the Codex CLI and lists only models that passed the
 * entry tests (gpt-5.5); a server offers it only once setup has built the Codex image and the owner has signed in with ChatGPT (D49).
 */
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
export type ProviderRefusal = "model_not_for_provider" | "provider_via_resources" | "provider_not_signed_in";
/**
 * Signing in to a provider from the web (P1, Settings → AI providers), D49. OpenAI signs in only with the owner's ChatGPT
 * account, by device code, never an API key (owner, request #7, 2026-12-05). Works from any browser, a phone included.
 *
 * All owner only (session, CSRF), and two-step sign-in set up and passed (403 `2fa_required`).
 * POST /api/providers/:id/signin -> 200 DeviceSignInStart. The page shows `userCode` and a link to `verificationUrl` (always
 *   https on auth.openai.com; the server refuses any other). `userCode` is in this response only: never in a poll, log or
 *   audit row. Keep it out of browser storage and clear it when the flow ends. One flow at a time: a second POST while one is
 *   waiting gets 409 `signin_in_progress` and starts nothing, even from the session that started it (cancel it first).
 * GET /api/providers/:id/signin/:flow -> 200 { status: DeviceSignInStatus }. Poll every few seconds until it isn't "waiting".
 *   "done": signed in; GET /api/providers then shows the provider with kind "chatgpt". "expired": the code ran out (after
 *   `expiresAt`). "denied": OpenAI refused it. 404 for a flow id that isn't this session's (another device's included).
 * DELETE /api/providers/:id/signin/:flow -> 204 cancels this session's flow; 404 otherwise.
 * Gemini (D103) signs in with the owner's Google account by pasting a code, not by device code: POST /api/providers/gemini/signin
 * -> 200 {url}: the owner opens it, signs in, and Google shows a code. PUT /api/providers/gemini/signin {code} -> 204 once signed in
 * (GET /api/providers then shows kind "google"); 400 {code: "no_flow" | "bad_code" | "exchange_failed" | "no_project"} otherwise.
 * One flow per session, ten minutes; DELETE /api/providers/gemini/signin cancels it. The tokens never leave the server.
 * DELETE /api/providers/:id/signin -> 204 cancels this session's own waiting flow without its id (after a reload or a closed
 *   tab, so the owner isn't locked out by 409 until the code expires); 404 if this session has none. Never another session's.
 * DELETE /api/providers/:id -> 204 signs out: the sign-in is deleted; agents keep their records, and their turns are refused
 *   until the owner signs in again.
 * PUT /api/providers/:id: OpenAI takes no API key; refused with `sign_in_with_chatgpt`. Claude: see the pasted token below (D59).
 * The tokens stay on the server (CredentialStore, mode 0600) and are never returned, logged, audited or sent to a container.
 * Audited: provider.signin_started, then provider.signed_in, provider.signin_expired or provider.signin_denied; provider.signed_out.
 *
 * Refusals (`code`; status 400 unless noted):
 *   provider_unknown         404  no such provider on this server.
 *   sign_in_not_here              this provider signs in another way (Claude: `orcie setup` on the server's machine).
 *   sign_in_with_chatgpt          PUT with an API key.
 *   2fa_required             403  two-step sign-in not set up and passed in this session.
 *   signin_in_progress       409  a flow is already waiting.
 *   device_code_unavailable  503  OpenAI has turned sign-in by code off: run `orcie provider signin openai --browser` on the
 *                                 computer running Orcie. The server never falls back to another flow by itself.
 *   provider_unreachable     502  OpenAI could not be reached, or answered with something unusable (a link off its host included).
 */
export interface DeviceSignInStart {
    readonly id: string;
    readonly verificationUrl: string;
    readonly userCode: string;
    readonly expiresAt: string;
}
export type DeviceSignInStatus = "waiting" | "done" | "expired" | "denied";
export type ProviderCredentialRefusal = "provider_unknown" | "sign_in_not_here" | "sign_in_with_chatgpt" | "2fa_required" | "signin_in_progress" | "device_code_unavailable" | "provider_unreachable" | "token_invalid" | "bad_request";
/**
 * Claude sign-in by pasted token (D59 step 1). The owner runs `claude setup-token` on any computer and pastes what it prints.
 *
 * PUT /api/providers/claude with exactly `{ "token": string }` -> 204, no body; nothing about the token ever comes back. The new
 *   token is used on each agent's next turn, with no restart: agents shown as `provider_signed_out` clear at once (a status event).
 * DELETE /api/providers/claude -> 204 signs out.
 * Both: owner only (session, CSRF) and two-step sign-in set up and passed (403 `2fa_required`). The terminal command
 *   `orcie provider signin claude` stays for owners without two-step sign-in.
 * Refusals (`code`, none ever repeating the input): 403 `2fa_required`; 400 `token_invalid` (fails the check below);
 *   400 `bad_request` (any other field, not JSON, or a raw body over CLAUDE_TOKEN_BODY_MAX bytes, refused before cleaning);
 *   404 `provider_unknown`.
 * Audited: `provider.signed_in` / `provider.signin_failed` / `provider.signed_out`, with the provider id only.
 *
 * Page, server and CLI check the same way: `normalizeClaudeToken`, then CLAUDE_TOKEN_PATTERN. Only subscription (`oat`) tokens:
 * an API key (`sk-ant-api…`) is refused, so billing never moves from the subscription to an API account without a choice.
 */
export declare const CLAUDE_TOKEN_PATTERN: RegExp;
export declare const CLAUDE_TOKEN_MAX = 2000;
export declare const CLAUDE_TOKEN_BODY_MAX = 8192;
/** Removes ASCII whitespace anywhere (a trailing newline, a terminal's line wraps). Nothing else is changed or "fixed". */
export declare const normalizeClaudeToken: (s: string) => string;
/** True when the cleaned value is a Claude subscription token as `claude setup-token` prints it. */
export declare const isClaudeToken: (cleaned: string) => boolean;
/** The fixed text for `token_invalid`: says what's expected, never what was sent. */
export declare const CLAUDE_TOKEN_HINT = "Paste the token that `claude setup-token` printed (it starts with sk-ant-oat).";
