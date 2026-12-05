import type { ModelRules } from "./model-proxy.js";
/** Only the streaming Responses call; Codex makes no other request through the tunnel (measured: no models, no telemetry). */
export declare function allowedOpenAI(method: string, path: string): boolean;
/** P1: the hired model exactly (one approved model; no family or alias). */
export declare const allowedOpenAIModel: (hired: string, requested: unknown) => boolean;
/** Top-level fields the pinned CLI sends. Not previous_response_id or conversation (server-side state), nor anything else. */
export declare const OPENAI_BODY_KEYS: readonly string[];
/** Plain client tools only: no hosted web_search, file_search, code_interpreter, mcp, image_generation or computer_use. */
export declare const OPENAI_TOOL_TYPES: readonly string[];
/** What a tool_search_output may list: client tools, and namespaces of them (how Codex delivers MCP tools). */
export declare const OPENAI_SEARCH_TOOL_TYPES: readonly string[];
/** Input items: the measured ones, plus `reasoning`, which the CLI echoes back from a real model (encrypted). */
export declare const OPENAI_ITEM_TYPES: readonly string[];
export declare const OPENAI_ROLES: readonly string[];
/** Message content parts. input_image only as a data: URL (never a URL Anthropic- or OpenAI-side would fetch, never a file id). No input_file. */
export declare const OPENAI_PART_TYPES: readonly string[];
export declare const OPENAI_INCLUDE: readonly string[];
/** Why this Responses body may not go to OpenAI, or undefined. */
export declare function openaiBodyRefusal(hired: string, raw: ArrayBuffer): string | undefined;
export declare const OPENAI_API = "https://api.openai.com";
export declare const CHATGPT_CODEX = "https://chatgpt.com/backend-api/codex";
/** The owner's OpenAI sign-in, as stored in the CredentialStore: an API key, or a ChatGPT login (OAuth). */
export type OpenAICredential = {
    kind: "api_key";
    key: string;
} | {
    kind: "chatgpt";
    accessToken: string;
    accountId: string;
    refreshToken?: string;
    expiresAt?: number;
};
export declare function parseOpenAICredential(stored: string): OpenAICredential | undefined;
/**
 * client_metadata goes to OpenAI on the owner's account. The pinned CLI fills it with session_id, turn_id, root_turn_id,
 * x-codex-installation-id and x-codex-turn-metadata (measured): the same identifying data dropped from the x-codex-* headers.
 * Sent as {} instead (QA and lead on 2e3829d). Runs after the checks, so the body is known-good JSON.
 */
export declare function stripClientMetadata(raw: ArrayBuffer): ArrayBuffer;
/**
 * Each credential goes only to its own host, with no fallback: an API key to api.openai.com/v1/responses, a ChatGPT login to
 * chatgpt.com/backend-api/codex/responses. The account header is set here from the stored credential, never from the client.
 * `bases` is only for tests (fakes).
 * `allowChatGPT`: the ChatGPT-login route is off unless this is set (lead, 2026-12-05): it calls a non-public endpoint as the
 * Codex app on the owner's account, which waits on the owner's terms decision (request #7). API keys need no such switch.
 */
export declare function openaiRules(bases?: {
    api?: string;
    chatgpt?: string;
    allowChatGPT?: boolean;
}): ModelRules;
