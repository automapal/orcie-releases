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
