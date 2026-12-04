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
/**
 * Environment for an agent's container: its own platform token and the Claude subscription token, nothing else.
 * Only this provider's token is mounted, so an agent never sees another provider's token (D21, D25).
 */
export declare function claudeContainerEnv(credentials: CredentialStore, agentToken: string): Record<string, string>;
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
}
export declare function createClaudeProvider(opts: ClaudeProviderOptions): AiProvider;
