import { AsyncLocalStorage } from "node:async_hooks";
import type { AuditLog } from "../ports.js";
/** D115: the co-owner whose request is running; every audit row it causes says so, with no change to the 100 call sites. */
export declare const auditActor: AsyncLocalStorage<{
    id: string;
}>;
export declare function openSqliteAudit(dataDir: string, workspaceId: string): AuditLog & {
    close(): void;
};
