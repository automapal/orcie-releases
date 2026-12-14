import { type HostRunner, type HostSessions } from "../domain/host-agents.js";
import { type HostTunnelDeps } from "./host-tunnel.js";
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
    audit(kind: string, agentId: string, detail?: string): void;
}
export interface HostWiring {
    sessions: HostSessions;
    provider: AiProvider;
    tunnel: HostTunnelDeps;
}
/** The interim hooks: the pre-hook refuses every tool (exit 2, Claude Code shows its stderr to the model); the post-hook does nothing. */
export declare const DENY_ALL_PRE_HOOK = "process.stderr.write(\"Orcie: tools are not available to agents on this Mac yet.\\n\"); process.exit(2);\n";
export declare function createHostWiring(d: HostWiringDeps): HostWiring;
