import type { DoctorCheck } from "@orcie/contract";
export interface DoctorFacts {
    /** False with the fake provider (tests, `--fake`): provider and container rows don't apply. */
    readonly containers: boolean;
    /** Providers signed in on this server, by display name. */
    readonly signedIn: readonly string[];
    /** Container agents whose provider isn't signed in, by name, with that provider's display name. */
    readonly signedOutAgents: readonly {
        readonly name: string;
        readonly provider: string;
    }[];
    /** Container agents whose last container start or restart failed (cleared by a later success). */
    readonly startFailed: readonly {
        readonly id: string;
        readonly name: string;
    }[];
    /** How many container agents there are. */
    readonly agentCount: number;
    /** D58(d): agents whose browser had to stay off at their last start, and why. */
    readonly browserOff: readonly {
        readonly name: string;
        readonly why: "wrong_profile" | "start_failed";
    }[];
    /** Free space for the data folder in bytes; undefined when it can't be read. */
    readonly diskFreeBytes: number | undefined;
    /** The server log's size in bytes; undefined when there is none. */
    readonly logBytes: number | undefined;
}
export declare function doctorChecks(f: DoctorFacts): DoctorCheck[];
