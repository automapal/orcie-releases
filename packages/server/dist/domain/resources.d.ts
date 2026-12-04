import type { AgentResources } from "@orcie/contract";
export declare const DEFAULT_RESOURCES: AgentResources;
export declare const MIN_CPUS = 0.25;
export declare const MIN_MEMORY_MB = 256;
/** One agent may take at most this share of the host's memory, so a hire cannot starve the machine. */
export declare const MAX_MEMORY_SHARE = 0.75;
export interface HostResources {
    readonly cpus: number;
    readonly memoryMb: number;
}
export type Checked = {
    ok: true;
    value: AgentResources;
} | {
    ok: false;
    error: string;
};
export declare function checkResources(raw: unknown, host: HostResources): Checked;
