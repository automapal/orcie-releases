import type { PairingRecord } from "../ports.js";
export type SqlitePairing = PairingRecord & {
    close(): void;
};
export declare function openSqlitePairing(dataDir: string, workspaceId: string): SqlitePairing;
