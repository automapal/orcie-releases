/**
 * One server per data directory (D87). Two servers on one directory would both read the same delivery cursor and both answer
 * the same message. The lock is a file made with `wx` (it fails if it exists) holding the owner's pid. A lock whose pid is
 * dead is taken over; a live one makes the second server refuse to start.
 */
export declare class DataDirLockedError extends Error {
    readonly pid: number;
    readonly dataDir: string;
    constructor(pid: number, dataDir: string);
}
export interface DataDirLock {
    release(): void;
}
export declare const lockPath: (dataDir: string) => string;
export declare function acquireDataDirLock(dataDir: string, opts?: {
    pid?: number;
    alive?: (pid: number) => boolean;
    bootMs?: number;
    betweenReadAndTakeover?: () => void;
}): DataDirLock;
