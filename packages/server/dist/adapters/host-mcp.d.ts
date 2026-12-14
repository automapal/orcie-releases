import type { HostHookDeps } from "./host-hook.js";
export interface HostMcpAnswer {
    status: number;
    body?: unknown;
}
/** One JSON-RPC message from Claude Code. `key` is the bearer it sent. Never throws. */
export declare function hostMcpHandle(d: HostHookDeps, key: string | undefined, body: unknown): Promise<HostMcpAnswer>;
