import type { ContainerRuntime, CredentialStore, ContainerInfo } from "../ports.js";
export interface AgentContainers {
    /** Starts the agent's container if it is not running on the current image; idempotent. Storage is kept. */
    ensure(agentId: string): Promise<ContainerInfo>;
    /** The agent's own platform token, for the provider to call its service. */
    token(agentId: string): string | undefined;
    /** Where an agent's CPU and memory come from, asked at every start so a recreated container keeps its limits (D33). */
    useLimits(limitsFor: (agentId: string) => {
        cpus: number;
        memoryMb: number;
    } | undefined): void;
    /** Applies new limits to the agent's container now if it exists; a container not yet made gets them at its start (useLimits). */
    setLimits(agentId: string, limits: {
        cpus: number;
        memoryMb: number;
    }): Promise<void>;
    /** The engine's CPUs and memory, if the runtime can tell. */
    engine(): Promise<{
        cpus: number;
        memoryMb: number;
    } | undefined>;
    /** Restart: removes the container and starts a new one on the current image. Storage is kept. */
    recreate(agentId: string): Promise<ContainerInfo>;
    /** Stops the container without removing it (before packing its storage); `ensure` starts it again. */
    halt(agentId: string): Promise<void>;
    /** Lay-off: removes the container for good and drops the agent's platform token. Storage stays on disk. */
    retire(agentId: string): Promise<void>;
    /** The agent's storage folder on the host. */
    storageDir(agentId: string): string;
}
/**
 * Per-agent container lifecycle: its storage folder, its own token (issued once, spec 02.5) and the one provider token it is
 * allowed to see (D21, D25). Only the Claude provider exists in v1, so every container gets the Claude token.
 */
export declare function createAgentContainers(opts: {
    runtime: ContainerRuntime;
    credentials: CredentialStore;
    image: string;
    dataDir: string;
    cpus?: number;
    memoryMb?: number;
    user?: string;
}): AgentContainers;
