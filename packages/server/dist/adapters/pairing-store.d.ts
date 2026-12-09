import { type PairingRecord, type PairingStore } from "../ports.js";
import { type NameKey } from "../domain/pairing.js";
import type { InviteClient } from "./invite-client.js";
export declare const ID_PATTERN: RegExp;
export interface PairingStoreOptions {
    record: PairingRecord;
    client: InviteClient;
    myName(): string | undefined;
    myKey(): Uint8Array;
    sign(msg: Uint8Array): Uint8Array;
    verify(key: Uint8Array, msg: Uint8Array, sig: Uint8Array): boolean;
    statement(name: string): Promise<NameKey | undefined>;
    now(): number;
    random(n: number): Uint8Array;
    newId(): string;
    audit(event: string, detail: Record<string, string>): void;
    /** Called after a pin was taken (a new one, or the same key again), so the paired instance can become a peer. */
    onPinned?(peer: {
        name: string;
        publicKey: Uint8Array;
    }): void;
    /** Asked before the pin: true when another peer already holds this name with a different key (the pairing then fails, nothing is touched). */
    peerConflict?(peer: {
        name: string;
        publicKey: Uint8Array;
    }): boolean;
}
export declare const fingerprint: (key: Uint8Array) => string;
export declare function createPairingStore(o: PairingStoreOptions): PairingStore & {
    tick(): Promise<void>;
    sweepOnStart(): Promise<void>;
    run(ms: number): void;
    stop(): void;
};
