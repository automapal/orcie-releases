import { type ModelLimiter, type ModelRules } from "./model-proxy.js";
export declare const HOST_KEY_PREFIX = "orcie-host-";
export interface HostKeys {
    /** A new key for this agent's session; any older key of the agent stops working. */
    issue(agentId: string): string;
    /** The agent a key belongs to, or undefined. */
    who(key: unknown): string | undefined;
    revoke(agentId: string): void;
}
/** Only the keys' hashes are kept, so a heap dump or a log of this map holds no usable key. */
export declare function createHostKeys(): HostKeys;
export interface HostModelCall {
    method: string; /** The path after the tunnel's prefix, with its query: /v1/messages?beta=true. */
    path: string;
    headers: Record<string, string | string[] | undefined>;
    body?: ArrayBuffer;
}
export interface HostTunnelDeps {
    keys: HostKeys;
    fetch: typeof fetch;
    /** The agent's hire, or undefined when it is no host agent (laid off, or never one). */
    agent(agentId: string): {
        hiredModel: string;
        rules: ModelRules;
        webAllowed: boolean;
        maxTokens?: number;
    } | undefined;
    /** The host-agent switch (D114): read at every call. */
    enabled(): boolean;
    credential(): string | undefined | Promise<string | undefined>;
    limiter: ModelLimiter;
    audit(agentId: string, detail: string): void;
}
export declare function hostModelCall(d: HostTunnelDeps, c: HostModelCall, signal: AbortSignal): Promise<Response>;
