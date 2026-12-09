export declare const INVITE_TTL_MS: number;
export declare const KEY_LEN = 32;
export declare const NONCE_LEN = 16;
export declare const MAX_PENDING_IN = 5;
export type FrameKind = "invite" | "respond" | "reveal" | "confirm" | "ack" | "ready";
export type OutState = "waiting" | "code" | "paired" | "not_accepted" | "failed" | "cancelled";
export type InState = "code" | "confirming" | "paired" | "failed" | "declined";
export type InviteErrorCode = "name_unknown" | "self_invite" | "already_open" | "invite_blocked" | "invite_ended" | "rate_limited" | "cloud_unreachable" | "no_name";
export declare class PairingError extends Error {
    code: InviteErrorCode;
    constructor(code: InviteErrorCode);
}
export interface InviteView {
    id: string;
    direction: "out" | "in";
    name: string;
    state: OutState | InState;
    /** Six digits, only while the state is `code`. */
    code?: string;
    expiresAt: string;
}
export interface NameKey {
    name: string;
    publicKey: Uint8Array;
    instanceId: string;
}
export interface PairingPorts {
    now(): number;
    random(n: number): Uint8Array;
    newId(): string;
    /** This Orcie's active cloud name, or undefined when it is not linked or has no name. */
    myName(): string | undefined;
    myKey(): Uint8Array;
    sign(msg: Uint8Array): Uint8Array;
    verify(key: Uint8Array, msg: Uint8Array, sig: Uint8Array): boolean;
    /** The checked name statement (`verifyNameStatement`), or undefined when the name is unknown or the statement does not verify. */
    statement(name: string): Promise<NameKey | undefined>;
    send(to: string, kind: FrameKind, inviteId: string, payload: Record<string, string>): Promise<void>;
    decline(inviteId: string): Promise<void>;
    cancel(inviteId: string): Promise<void>;
    /** Pins a peer key. False when that name is already pinned to a different key: a pin is never replaced. */
    pin(peer: NameKey): boolean;
    audit(event: string, detail: Record<string, string>): void;
    changed(): void;
}
export declare function createPairing(p: PairingPorts): {
    list(): InviteView[];
    /** A: send the invite. */
    start(name: string): Promise<InviteView>;
    /** B: the owner pressed Accept. Only in `code`; a second press while `confirming` changes nothing. */
    accept(id: string): Promise<InviteView | undefined>;
    /** B: the owner declined. Reported to the cloud only. */
    decline(id: string): Promise<boolean>;
    /** A: the owner cancelled. */
    cancel(id: string): Promise<boolean>;
    /** The cloud says these invites were cancelled by the sender (the mailbox `ended` list). */
    ended(ids: string[]): void;
    /** One frame from the cloud mailbox. `from` is the sender's name as the cloud authenticated it. */
    onFrame(f: {
        inviteId: string;
        kind: FrameKind;
        from: string;
        payload: Record<string, unknown>;
    }): Promise<void>;
};
export type Pairing = ReturnType<typeof createPairing>;
