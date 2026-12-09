import type { KeyObject } from "node:crypto";
import { type NameKey } from "../domain/pairing.js";
export interface NameStatementOptions {
    base: string;
    fetch: typeof fetch;
    root: KeyObject;
    /** The stored, root-signed key list (the cloud client keeps it fresh). */
    keyList(): {
        token: string;
    } | undefined;
    /** Asks the cloud client for a fresh key list; used once when none is held or no live key checks the statement. */
    refreshKeys(): Promise<void>;
    nowS(): number;
    /** The abort signal for each statement request; defaults to 10 s. Injected so tests need no real timer. */
    signal?(): AbortSignal;
}
export declare function createNameStatement(o: NameStatementOptions): (name: string) => Promise<NameKey | undefined>;
