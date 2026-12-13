export declare const ANTHROPIC_API = "https://api.anthropic.com";
export declare const MODEL_BODY_MAX: number;
export declare const MODEL_CALLS_PER_MINUTE = 300;
export declare const MODEL_CONCURRENT_PER_AGENT = 8;
/** The largest max_tokens a request may ask for. */
export declare const MAX_OUTPUT_TOKENS = 128000;
/** Anthropic calls an agent may make: messages, token counting, the model list. Query: nothing, or Claude Code's `beta=true`. */
export declare function allowedAnthropic(method: string, path: string): boolean;
/**
 * The model lock, enforced here because exec can call the tunnel itself with the turn's key (QA on D46). A Claude agent may use
 * the family it was hired with (`sonnet` allows `claude-sonnet-…`; a full id allows only itself) and the Haiku family, which
 * Claude Code uses for background work such as titles. Nothing else.
 */
export declare function allowedClaudeModel(hired: string, requested: unknown): boolean;
/**
 * What the pinned Claude Code sends (measured in hook-ci, which fails if the CLI sends anything else): the top-level body keys,
 * plus the plain sampling settings, and its betas. Anything else is refused, so exec can't use the tunnel to switch on
 * Anthropic's server-side tools (MCP connector, code execution, Files) and reach out from Anthropic's side (lead, 00ec362).
 */
export declare const BODY_KEYS: readonly string[];
export declare const CLIENT_BETAS: readonly string[];
/**
 * Content blocks, at any depth of `messages` and `system`. Measured in hook-ci (text, tool_use, tool_result, image with a
 * base64 source), plus what the CLI echoes back from a real model or a file it reads: thinking, redacted_thinking, web
 * search's own blocks, and a PDF or text document. Sources are base64 or text only: a `url` (or `file`) source would make
 * Anthropic fetch it from its own side, past egress and /decide (QA on 5c82bfe).
 */
export declare const BLOCK_TYPES: readonly string[];
export declare const SOURCE_TYPES: readonly string[];
/**
 * Walks content (a string, or a list of blocks, whose `content` may nest). Returns why not, or undefined. `toolNames`: the
 * request's tool names, for tool_reference; `inToolResult`: whether `v` is a tool_result's content.
 */
export declare function contentRefusal(v: unknown, depth?: number, toolNames?: ReadonlySet<string>, inToolResult?: boolean): string | undefined;
/**
 * Betas dropped, never forwarded and never refused (2026-12-05): the CLI turned on `fallback-credit-2026-06-01` remotely, and
 * every turn was refused. Its name says it lets a call fall back to paid credit at the subscription limit; the owner said no
 * spending, so the proxy doesn't opt in on the owner's behalf. Without it, a call at the limit fails with Anthropic's own
 * limit error. Any other unknown beta is still refused.
 */
export declare const DROPPED_BETAS: readonly RegExp[];
/** The dropped betas a client header carried, for the audit line (QA: shows whether the CLI starts depending on one). */
export declare function droppedBetas(headers: unknown): string[];
/** Every beta must be on CLIENT_BETAS or dropped (DROPPED_BETAS). Returns why not, or undefined. */
export declare function betaRefusal(header: unknown): string | undefined;
/**
 * Checks a messages or count_tokens body: JSON, only known keys, plain tools (web search only in a turn with web on, as
 * /decide treats WebSearch), the locked model, and a bounded max_tokens. Returns why not, or undefined.
 */
export declare function bodyRefusal(hired: string, raw: ArrayBuffer, web?: boolean, modelOk?: (hired: string, requested: unknown) => boolean): string | undefined;
/** The headers sent upstream: the forwardable ones from the CLI (no credential among them, CR/LF refused), then the real one. */
export declare function upstreamHeaders(client: unknown, credential: string): Record<string, string>;
/**
 * One provider's side of the proxy (D46): which calls may pass, the checks on their headers and body, and where they go with
 * which credential headers. Each provider brings its own; proxyModelCall has no default, so a call is only ever checked by the
 * rules of the provider the agent was hired with.
 */
export interface ModelRules {
    /** The provider segment of /model/<provider>/… this agent may use. */
    provider: "anthropic" | "openai" | "gemini";
    allowed(method: string, path: string): boolean;
    headerRefusal(clientHeaders: Record<string, unknown> | undefined): string | undefined;
    bodyRefusal(hired: string, raw: ArrayBuffer, webAllowed: boolean, path: string): string | undefined;
    /** After the checks pass: the body as sent upstream, if the provider's rules change it (none for Anthropic). */
    rewrite?(raw: ArrayBuffer, path: string, credential: string): ArrayBuffer;
    /** The answer's bytes as passed on, when the provider's call is made in another shape than the container's (Gemini: Code Assist's wrapper). */
    transformResponse?(path: string): TransformStream<Uint8Array, Uint8Array>;
    /** The upstream URL and headers for this stored credential, or a reason it can't be used. */
    upstream(path: string, clientHeaders: unknown, credential: string): {
        url: string;
        headers: Record<string, string>;
    } | {
        refused: string;
    };
}
/** Anthropic (Claude agents). `base` is only for tests (a fake API). */
export declare function anthropicRules(base?: string): ModelRules;
/** D112: OpenRouter's Anthropic-compatible API. */
export declare const OPENROUTER_API = "https://openrouter.ai/api";
/** The key's shape (OpenRouter's own prefix); nothing else is stored or sent as a bearer. */
export declare const OPENROUTER_KEY: RegExp;
/**
 * D112: the rules for an OpenRouter agent, which runs Claude Code. The container's CLI speaks Anthropic's wire format to the
 * tunnel's `anthropic` segment (the CLI's own), so `provider` is that segment; what differs is where the call goes and with what:
 * only POST /v1/messages, on OpenRouter's host, with the owner's key as the bearer, and no model but the hired one (its id is
 * OpenRouter's, e.g. openai/gpt-5; the CLI is told every family means that model). The key never leaves the server.
 */
export declare function openrouterRules(base?: string): ModelRules;
export interface ModelCallLine {
    id: string;
    provider: string;
    method: string;
    path: string;
    headers?: unknown;
    length?: unknown;
}
export interface ModelProxyDeps {
    fetch: typeof fetch;
    /** The container's agent service and its token. */
    base: string;
    agentToken: string;
    /** Commander item 3b: told the provider's status for each answer that came back (the turn uses a 429 to name a usage limit). */
    onUpstreamStatus?: (status: number) => void;
    agentId: string;
    /** The model the agent was hired with, for the model lock. */
    hiredModel: string;
    /** Whether web search may run: the agent's web setting, read as each call arrives (lead and QA, 5165349). */
    webAllowed(): boolean;
    credential(): string | undefined | Promise<string | undefined>;
    /** The hired provider's rules (anthropicRules, openaiRules). Required: there is no default. */
    rules: ModelRules;
    /** Per-agent limits, shared across turns (see createModelLimiter). */
    limiter: ModelLimiter;
    audit?: (agentId: string, detail: string) => void;
    /** One JSON line per upstream call (see modelCallLine); the server log. Never a body, key or header value but retry-after. */
    log?: (line: string) => void;
    /** Restricted turns: the most output tokens one call may ask for. The request is rewritten down to it (and extended thinking dropped, which needs a larger budget). */
    maxTokens?: number;
}
/** Lowers max_tokens (and the OpenAI spellings) to `n` and drops extended thinking; the rest of the request is untouched. Not JSON: unchanged (the body checks refuse it before). */
export declare function capOutput(raw: ArrayBuffer, n: number): ArrayBuffer;
/** The structured log line for one upstream call. Only numbers, the path without its query, and retry-after. */
export declare function modelCallLine(f: {
    agentId: string;
    method: string;
    path: string;
    phase: "start" | "done" | "failed";
    status?: number;
    headersMs?: number;
    totalMs?: number;
    retried?: boolean;
    retryAfter?: string | null;
    bytes?: number;
    firstByteMs?: number;
    lastByteMs?: number;
}): string;
export interface ModelLimiter {
    take(agentId: string): boolean;
    done(agentId: string): void;
}
/** Per agent: at most MODEL_CONCURRENT_PER_AGENT calls at once and MODEL_CALLS_PER_MINUTE in any minute. */
export declare function createModelLimiter(now?: () => number, perMinute?: number, concurrent?: number): ModelLimiter;
/** Handles one model_request: always ends by answering the container (the provider's answer, or a refusal). */
export declare function proxyModelCall(d: ModelProxyDeps, l: ModelCallLine, signal: AbortSignal): Promise<void>;
