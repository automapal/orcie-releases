export declare const RESET_TTL_MS: number;
export declare const EMAIL_FAILS: {
    readonly max: 5;
    readonly windowMs: number;
};
export declare const ADDRESS_FAILS: {
    readonly max: 20;
    readonly windowMs: 3600000;
};
export declare const normalizeLogin: (e: string) => string;
export declare const RESET_TOKEN_SHAPE: RegExp;
export interface PasswordStore {
    /** The stored hash of a person, if they have a password. */
    hashOf(personId: string): string | undefined;
    /** Sets or replaces a person's password hash. */
    set(personId: string, hash: string, at: Date): void;
    has(personId: string): boolean;
    /** A reset link for a person with a password: the token comes back once. */
    createReset(personId: string, at: Date): string;
    /** Uses a reset token: the person it belongs to, or undefined (unknown, used, expired). One guarded statement. */
    useReset(token: string, at: Date): string | undefined;
    /** Whether the token names a reset that can still be used. Takes nothing. */
    resetUsable(token: string, at: Date): boolean;
    /** Counts a failed sign-in against an email and an address. */
    fail(email: string, address: string, at: Date): void;
    /** Whether sign-in is closed to this email (5 failures in 15 minutes) or this address (20 in an hour). */
    locked(email: string, address: string, at: Date): boolean;
    /** A success clears the email's own failures. */
    clearFailures(email: string): void;
    close(): void;
}
export declare function openSqlitePasswords(dataDir: string, workspaceId: string): PasswordStore;
