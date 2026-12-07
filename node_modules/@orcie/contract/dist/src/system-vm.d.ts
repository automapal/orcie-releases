export type VmRuntime = "colima" | "docker-desktop" | "linux";
export type VmState = "ok" | "restarting" | "failed";
export type VmWarning = "low_disk" | "mem_near_vm" | "overcommit";
/** A machine size. Whole CPUs and whole GiB. */
export interface VmSize {
    readonly cpus: number;
    readonly memGiB: number;
    readonly diskGiB: number;
}
/** The two-step part of VmStatus. */
export interface VmDetail {
    /** The Mac itself. */
    readonly host: {
        readonly cpus: number;
        readonly memGiB: number;
    };
    /** The VM's size and what is in use now. */
    readonly vm: VmSize & {
        readonly memUsedGiB: number;
        readonly diskUsedGiB: number;
    };
    /** What setup suggests on this Mac. */
    readonly defaults: VmSize;
    /** The most Orcie will set: about a quarter of the memory and 2 CPUs stay with macOS. */
    readonly recommendedMax: VmSize;
    /** The sum of every agent's CPU and memory ceiling (ceilings, not reservations). */
    readonly agentsCeiling: {
        readonly cpus: number;
        readonly memGiB: number;
    };
    /** What a resize would stop besides this Orcie's agents, so the confirm screen can name it before the owner confirms. */
    readonly alsoStops: readonly VmAlsoStops[];
}
export interface VmStatus {
    readonly runtime: VmRuntime;
    readonly state: VmState;
    /** Plain text, only when state is "failed". */
    readonly reason?: string;
    readonly warnings: readonly VmWarning[];
    readonly diskFreeGiB: number;
    /** Only for a session that passed two-step sign-in. */
    readonly detail?: VmDetail;
}
export interface VmResizeRequest extends VmSize {
    readonly confirm: true;
}
export interface VmResizeAccepted {
    /** When the restart begins (ISO time). */
    readonly restartAt: string;
    /** What else in the same VM stops too: other Orcie stacks (by workspace, e.g. acceptance) and other containers by name. */
    readonly alsoStops: readonly VmAlsoStops[];
}
/** Another Orcie stack (containers named orcie-<workspace>-<agent> with another workspace), or any other container. */
export interface VmAlsoStops {
    readonly kind: "orcie-stack" | "container";
    readonly name: string;
    /** For an Orcie stack: how many of its containers are running. */
    readonly count?: number;
}
export type VmError = "bad_size" | "disk_shrink" | "confirm_needed" | "not_resizable" | "busy" | "no_change" | "2fa_required";
/** Free disk below this many GiB raises `low_disk`. */
export declare const VM_LOW_DISK_GIB = 15;
/** D75/D79: the disk setup gives a new VM, in GiB. It can only grow later. */
export declare const VM_DEFAULT_DISK_GIB = 60;
/**
 * D75/D79: the most Orcie will set on a machine with `host`: a quarter of the memory (at least 2 GiB) and 2 CPUs stay with
 * macOS. One function for setup, the server's resize check and the Settings screen, so all three give the same numbers.
 */
export declare function maxVmSize(host: {
    readonly cpus: number;
    readonly memGiB: number;
}): VmSize;
/**
 * D75/D79: what setup gives a new VM, with no question asked: up to 4 CPUs and 8 GiB, never more than half the machine's
 * memory or more than `maxVmSize`, and 60 GiB of disk. An 8 GiB Mac gets 4 GiB; a 4-core Mac gets 2 CPUs.
 */
export declare function recommendedVmSize(host: {
    readonly cpus: number;
    readonly memGiB: number;
}): VmSize;
