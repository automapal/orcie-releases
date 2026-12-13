/** One browser sign-in. Only the sha256 of the cookie token is stored, never the token. Times are epoch milliseconds. */
export interface WebSession {
    csrf: string;
    created: number;
    last: number;
    /** Passed the second factor (spec 04 section 2). */ passed: boolean;
    /** Whose sign-in it is ("owner" for the owner). */ personId: string;
    /** A random id the owner sees in the sessions list; never the cookie or its hash. */ publicId: string;
    /** C1 (QA): the public Host it was made on, or "" for the local address. It works only there. */ host?: string;
    /** D94: the browser and system it was made from ("Chrome on Android"), for the owner's notice. */ device?: string;
    /** D94: made on a device that had never signed in before. */ deviceNew?: boolean;
}
export interface WebSessionRow extends WebSession {
    keyHash: string;
}
export interface WebSessionStore {
    get(keyHash: string): WebSession | undefined;
    /** Adds a sign-in and ends that person's earliest-added ones beyond `max` (spec 04 section 1: per person). */
    add(keyHash: string, s: WebSession, max: number): void;
    touch(keyHash: string, last: number): void;
    delete(keyHash: string): void;
    /** Ends every sign-in but `keep`; with `unpassedOnly`, only those that have not passed 2FA. */
    deleteOthers(keep: string, unpassedOnly: boolean): void;
    /** The same for one member: passing or enrolling ends only that person's other sign-ins (D78). */
    list(): WebSessionRow[];
    byPublicId(publicId: string): WebSessionRow | undefined;
    /** Ends every sign-in of a person; returns their key hashes, so live streams can be cut. */
    deletePerson(personId: string): string[];
    /** D109: end a person's other sign-ins (keeps the one making the change); returns the ended keys. */
    deletePersonExcept(personId: string, keep: string): string[];
    /** Ends every sign-in (C1: the instance's name changed); returns their key hashes, so live streams can be cut. */
    deleteAll(): string[];
    /** Disconnect: ends every sign-in made through a public address (a non-empty Host); local ones stay. Returns their key hashes. */
    deletePublic(): string[];
    /** D94: records a device id (its hash) and says whether it had signed in before (the install's first device counts as known). */
    /** Records the device; true when it signed in before. `firstIsKnown`: the person's very first device counts as known (lead:
     * only when it signs in on 127.0.0.1; a headless install's first sign-in through the public address raises the notice). */
    knownDevice(personId: string, idHash: string, at: number, firstIsKnown: boolean): boolean;
    /** Removes every sign-in past the idle or absolute limit. */
    purge(now: number, idleMs: number, maxMs: number): void;
    close(): void;
}
/** Browser sign-ins kept in the database, so they survive a restart (`./orcie down` then `up`). */
export declare function openSqliteWebSessions(dataDir: string, workspaceId: string): WebSessionStore;
