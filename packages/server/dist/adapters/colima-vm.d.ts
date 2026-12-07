import type { VmRuntime, VmSize } from "@orcie/contract";
export declare const COLIMA_PROFILE = "orcie";
/** Colima names a profile's Docker context `colima-<profile>`. */
export declare const COLIMA_CONTEXT = "colima-orcie";
export type Exec = (bin: string, args: readonly string[], timeoutMs: number) => Promise<{
    code: number;
    stdout: string;
}>;
export interface VmReading {
    readonly size: VmSize;
    /** Undefined when the VM didn't say. */
    readonly memUsedGiB?: number;
    readonly diskUsedGiB?: number;
}
export interface VmEngine {
    /** Which engine Docker uses now: "colima" only when it is Orcie's own profile. */
    runtime(): Promise<VmRuntime>;
    /** The profile's size and use; undefined when it can't be read. */
    read(): Promise<VmReading | undefined>;
    /** Stops and starts the profile at `size`. Only the "orcie" profile, never another. */
    resize(size: VmSize): Promise<{
        ok: true;
    } | {
        ok: false;
        reason: string;
    }>;
    /** Names of the containers running in Docker now. */
    containers(): Promise<readonly string[]>;
}
export interface ColimaVmOptions {
    readonly platform?: string;
    readonly exec?: Exec;
    readonly exists?: (p: string) => boolean;
    /** How long a stop or a start may take before the resize counts as failed. */
    readonly restartMs?: number;
}
export declare function openColimaVm(o?: ColimaVmOptions): VmEngine;
