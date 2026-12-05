import { type ReadStream } from "node:fs";
import type { Readable } from "node:stream";
/** How many first bytes are kept for type detection. */
export declare const HEAD_BYTES = 4096;
export type Received = {
    ok: true;
    tmp: string;
    size: number;
    head: Uint8Array;
}
/** `too_large`: over the per-file cap; `disk_quota`: over what is left of the instance total; `aborted`: the client went away. */
 | {
    ok: false;
    code: "too_large" | "disk_quota" | "aborted";
};
export interface FileDisk {
    receive(body: Readable, limits: {
        maxBytes: number;
        quotaLeft: number;
    }): Promise<Received>;
    /** Moves a received upload to its id. */
    commit(tmp: string, id: string): void;
    discard(tmp: string): void;
    /** The stored bytes, or undefined when the id is not a file id or nothing is stored under it. */
    open(id: string): {
        stream: ReadStream;
        size: number;
    } | undefined;
    remove(id: string): void;
}
export declare function openFileDisk(dataDir: string): FileDisk;
