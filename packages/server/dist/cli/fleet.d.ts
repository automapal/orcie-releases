import { type Deps } from "./ops.js";
/** Agent statuses that mean a turn is running or about to: a restart waits for these to end. */
export declare const BUSY_STATUSES: readonly string[];
/** `orcie logs [-n N] [-f]`: the server log's last lines, or follows it. */
export declare function logs(d: Deps, o?: {
    lines?: number;
    follow?: boolean;
}): Promise<number>;
/** Each agent's live status, from the running server; undefined when it can't be asked. */
export declare function fleet(d: Deps, port: number): Promise<Array<{
    id: string;
    name: string;
    status: string;
}> | undefined>;
/**
 * `orcie restart [--now] [--wait=SECONDS]`: waits until no agent is working (default up to 10 minutes), then `down` and `up`.
 * If agents are still working when the wait ends, it does nothing and says who, unless --now.
 */
export declare function restart(d: Deps, o?: {
    now?: boolean;
    waitMs?: number;
    pollMs?: number;
}): Promise<number>;
/**
 * `orcie recreate <agent> | --all [--now]`: a new container on the same storage (memory, files and sessions stay), as after a
 * provider sign-in, an image or a resource change. Refuses while a target is working, unless --now (its turn is stopped).
 */
export declare function recreate(d: Deps, o: {
    agent?: string;
    all?: boolean;
    now?: boolean;
}): Promise<number>;
export interface DoctorCheck {
    readonly name: string;
    readonly level: "ok" | "warn" | "fail";
    readonly detail: string;
    readonly fix?: string;
}
/** `orcie doctor`: checks the install and the running stack, and says how to fix each problem. Exit 1 when anything failed. */
export declare function doctor(d: Deps): Promise<number>;
