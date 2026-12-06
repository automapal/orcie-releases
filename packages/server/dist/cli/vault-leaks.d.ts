import type { Deps } from "./ops.js";
export interface LeakScan {
    /** Files read and searched outside the browser profiles. */
    readonly files: number;
    /** Relative paths outside the browser profiles holding at least one secret, with the number of different secrets found. */
    readonly hits: readonly {
        path: string;
        secrets: number;
    }[];
    /** The same for the browser profiles (browser/<agent>/), reported apart. */
    readonly profileHits: readonly {
        path: string;
        secrets: number;
    }[];
    /** Files not read: too big, or unreadable. */
    readonly skipped: number;
}
/** Whether a data-folder path is inside a browser profile: browser/<agent>/... (Chrome's own stores live there). */
export declare const inBrowserProfile: (rel: string) => boolean;
/** Searches every regular file under `dir` (links are not followed) for any of `secrets`, as UTF-8 and as UTF-16LE. */
export declare function scanForSecrets(dir: string, secrets: readonly string[]): LeakScan;
/** The command: 0 when no secret is found outside the browser profiles, 1 when one is, 2 when the vault can't be opened. */
export declare function vaultLeaks(d: Deps, env?: NodeJS.ProcessEnv): number;
