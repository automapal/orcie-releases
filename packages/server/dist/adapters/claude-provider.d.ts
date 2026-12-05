import { type ModelLimiter, type ModelRules } from "./model-proxy.js";
import { type AiProvider, type ContainerRuntime, type CredentialStore } from "../ports.js";
export declare const CLAUDE_PROVIDER_ID = "claude";
/** One NDJSON line from a container is at most this long; longer aborts the turn (D32). */
export declare const MAX_LINE_BYTES: number;
/** What a session id looks like; anything else from a container is refused (D32). */
export declare const SESSION_ID: RegExp;
/** A pasted token: visible characters only, so it can never break the environment file it is mounted from. */
export declare const PASTED_TOKEN: RegExp;
/** Pulls the long-lived subscription token out of the CLI's sign-in output. */
export declare const extractToken: (output: string) => string | undefined;
export interface ClaudeProviderOptions {
    runtime: ContainerRuntime;
    credentials: CredentialStore;
    /** The agent's own platform token, which the service in its container checks on every turn. */
    agentToken(agentId: string): string | undefined;
    fetch?: typeof fetch;
    /** Runs the CLI's interactive sign-in and returns what it printed. Injectable for tests. */
    runSignIn?(): Promise<string>;
    /** Fallback when the sign-in tool's output holds no recognisable token (or the tool is missing): asks the owner to paste it. */
    askToken?(): Promise<string | undefined>;
    /** D46: every model call an agent makes through the server, and every refusal (no headers, ever). */
    modelAudit?(agentId: string, detail: string): void;
    /** D46: the provider's API host; a test points it at a fake. */
    modelUpstream?: string;
}
export declare function createClaudeProvider(opts: ClaudeProviderOptions): AiProvider;
type TurnInput = Parameters<AiProvider["runTurn"]>[0];
/** What a turn in an agent container needs; shared by every provider whose CLI runs behind our agent service (Claude, Codex). */
export interface ContainerTurnDeps {
    providerId: string;
    runtime: ContainerRuntime;
    agentToken(agentId: string): string | undefined;
    fetch: typeof fetch;
    /** Per agent, across all its turns. */
    limiter: ModelLimiter;
    /** The stored credential, per model call; may refresh it first (ChatGPT sign-in). */
    credential(): string | undefined | Promise<string | undefined>;
    rules: ModelRules;
    modelAudit?(agentId: string, detail: string): void;
}
/** One turn: POST /turn to the agent's service, then its NDJSON lines (text, tools, usage, tool calls, D46 model calls). */
export declare function runContainerTurn(t: ContainerTurnDeps, input: TurnInput): ReturnType<AiProvider["runTurn"]>;
export {};
