/** One browser sign-in. Only the sha256 of the cookie token is stored, never the token. Times are epoch milliseconds. */
export interface WebSession {
    csrf: string;
    created: number;
    last: number;
}
export interface WebSessionStore {
    get(keyHash: string): WebSession | undefined;
    /** Adds a sign-in and ends the oldest ones beyond `max` (spec 04 section 1). */
    add(keyHash: string, s: WebSession, max: number): void;
    touch(keyHash: string, last: number): void;
    delete(keyHash: string): void;
    /** Removes every sign-in past the idle or absolute limit. */
    purge(now: number, idleMs: number, maxMs: number): void;
    close(): void;
}
/** Browser sign-ins kept in the database, so they survive a restart (`./orcie down` then `up`). */
export declare function openSqliteWebSessions(dataDir: string, workspaceId: string): WebSessionStore;
