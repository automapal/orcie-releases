import type { AuditLog, Clock, FileIO, StoredFile, ToolContext } from "../ports.js";
import type { FileDisk } from "../adapters/file-disk.js";
/** Bytes fetch_file serves one agent in any 24 hours. A rolling window, not a running total: a total would lock an agent out
 *  for good after 2 GB, and a UTC-day count lets it take 4 GB across midnight. */
export declare const FETCH_BYTES_PER_24H: number;
export declare const SHARES_PER_MINUTE = 10;
export interface FileToolDeps {
    clock: Clock;
    audit: AuditLog;
    disk: Pick<FileDisk, "open" | "receive" | "commit" | "discard" | "remove">;
    store: {
        file(id: string): StoredFile | undefined;
        fileOrigin?(id: string): {
            senderRole: string;
            tainted: boolean;
        } | undefined;
        addFile(f: Omit<StoredFile, "messageSeq">): void;
        deleteFile?(id: string): void;
        agentFileBytes?(): number;
    };
    /** Is the agent a member of the conversation now (asked on every call). */
    isMember(agentId: string, conversationId: string): boolean;
    /** The instance-wide budget of stored bytes (domain/files.ts uploadBudget). */
    uploads: {
        start(): {
            take(n: number): boolean;
            release(): void;
        };
    };
    /** True when the text holds a vault secret or a live agent token: such a file is never shared. */
    holdsSecret(agentId: string, text: string): boolean;
    /** Posts the agent's message with the file attached; false if it can't post there now. */
    post(agentId: string, conversationId: string, text: string, tainted: boolean, fileId: string): boolean;
}
export interface FileTools {
    call(ctx: ToolContext, name: string, args: unknown, io: FileIO | undefined): Promise<string>;
}
export declare function createFileTools(d: FileToolDeps): FileTools;
/**
 * What share_file must never send (QA on D63): a vault secret, granted or not; a live external-agent token; the agent's own
 * container token. The agent service refuses its per-turn tokens and model keys on its side, where they live.
 */
export declare function platformSecretCheck(d: {
    vaultSecrets: (agentId: string) => ReadonlyArray<{
        secret: string;
    }>;
    containsLiveToken: (text: string) => boolean;
    agentToken: (agentId: string) => string | undefined;
}): (agentId: string, text: string) => boolean;
