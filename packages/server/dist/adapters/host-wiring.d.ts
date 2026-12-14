import { type HostRunner, type HostSessions } from "../domain/host-agents.js";
import { type HostTunnelDeps } from "./host-tunnel.js";
import { type HostHookDeps } from "./host-hook.js";
import type { AiProvider } from "../ports.js";
export interface HostAgentsConfig {
    /** Absolute paths: the Claude Code CLI and the node that runs the hook scripts. */
    readonly claude: string;
    readonly node: string;
    readonly tmux?: string;
    /** Tests: a fake tmux. */
    readonly runner?: HostRunner;
}
export interface HostWiringDeps {
    dataDir: string;
    cfg: HostAgentsConfig;
    /** The Settings switch. */
    enabled(): boolean;
    /** The agent's folder and hired model, or undefined when it is no host agent. */
    agent(agentId: string): {
        folder: string;
        model: string;
        webAllowed: boolean;
    } | undefined;
    /** The owner's Claude sign-in, used upstream only. */
    credential(): string | undefined;
    /** The tunnel's base URL on the loopback listener (known once the server listens). */
    baseUrl(): string;
    /** QA on 6077e4a2: the hire folder rule, checked again at every session start (a folder hired before it may break it). */
    folderRefusal?(folder: string): string | undefined;
    /** The hook decision endpoint's URL on the same listener. */
    hookUrl(): string;
    /** Slice 2b: Orcie's MCP endpoint on the same listener. Absent: the session gets no Orcie tools. */
    mcpUrl?(): string;
    audit(kind: string, agentId: string, detail?: string): void;
}
export interface HostWiring {
    sessions: HostSessions;
    provider: AiProvider;
    tunnel: HostTunnelDeps;
    hook: HostHookDeps;
}
export declare function createHostWiring(d: HostWiringDeps): HostWiring;
