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
}
export declare function openSqliteCloud(dataDir: string): CloudStore & {
    close(): void;
};
