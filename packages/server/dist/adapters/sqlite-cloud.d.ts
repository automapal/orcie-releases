export interface CloudStore {
    registration(): {
        instanceId: string;
        registeredAt: string;
    } | undefined;
    setRegistration(r: {
        instanceId: string;
        registeredAt: string;
    } | undefined): void;
    /** The held key list (its token) and the highest version accepted; the version survives even if the list is cleared. */
    keyList(): {
        version: number;
        token: string;
    } | undefined;
    highestVersion(): number;
    setKeyList(l: {
        version: number;
        token: string;
    }): void;
    /** Records a used assertion id until `expS` (seconds); false if it was already there. Expired ids are dropped first. */
    useJti(jti: string, expS: number, nowS: number): boolean;
    /** C1: this instance's name at the cloud, and a claim still waiting for the owner's approval. */
    nameState(): CloudName;
    setNameState(n: CloudName): void;
    /** Disconnect: the instance id whose registration the cloud has not yet confirmed deleted. Survives a restart. */
    pendingDelete(): string | undefined;
    setPendingDelete(instanceId: string | undefined): void;
    /** D94: the Google account this Orcie was connected with (shown to the owner only). Cleared on disconnect. */
    accountEmail(): string | undefined;
    setAccountEmail(email: string | undefined): void;
}
/** C1. `active`: the name is this instance's. `pending`: a claim waits for the owner on /approve. `refused`: the last claim
 * failed, with its code. A pending claim never replaces the active name until the cloud confirms it. */
export interface CloudName {
    readonly active?: string;
    readonly pending?: {
        readonly name: string;
        readonly requestId: string;
        readonly approveUrl: string;
        readonly until: number;
    };
    readonly error?: string;
}
export declare function openSqliteCloud(dataDir: string): CloudStore & {
    close(): void;
};
/**
 * D97: the active cloud name for `orcie status`. Read only (QA on 9ff24770): it opens orcie.db read-only, with no pragma and no
 * CREATE, so it never writes to a live database or makes one. Any failure (no file, no table, a lock, a bad file) gives nothing.
 */
export declare function readCloudName(dataDir: string): string | undefined;
