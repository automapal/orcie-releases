import { PairingError, type FrameKind } from "../domain/pairing.js";
export interface MailboxFrame {
    id: number;
    inviteId: string;
    kind: FrameKind;
    from: string;
    payload: Record<string, unknown>;
}
export interface Mailbox {
    frames: MailboxFrame[];
    ended: string[];
}
export interface InviteClientOptions {
    base: string;
    fetch: typeof fetch;
    /** The instance id the cloud knows this instance by; undefined while it is not linked. */
    instanceId(): string | undefined;
    sign(msg: Uint8Array): Uint8Array;
    nowS(): number;
    nonce(): string;
    /** The abort signal for each request; defaults to 15 s, so a hung connection ends the poll tick instead of holding it for ever. */
    signal?(): AbortSignal;
}
/**
 * Maps the cloud's refusal to the owner-facing codes; anything else, including a dead connection, is `cloud_unreachable`.
 * `rate_limited` ("too many invites today") is only the cloud's daily cap: body `rate_limited` and no `retry-after`. The per-address
 * limit (always with `retry-after`) and a full mailbox are 429s too, but they are the cloud being busy, not the owner's daily count.
 */
export declare function refusal(status: number, body: unknown, retryAfter?: boolean): PairingError;
export declare function createInviteClient(o: InviteClientOptions): {
    send(to: string, kind: FrameKind, inviteId: string, payload: Record<string, string>): Promise<void>;
    decline(inviteId: string): Promise<void>;
    cancel(inviteId: string): Promise<void>;
    poll(): Promise<Mailbox>;
    /** Tells the cloud these frames were taken, so it drops them. Called only after the frames were handled. */
    received(ids: number[]): Promise<void>;
};
export type InviteClient = ReturnType<typeof createInviteClient>;
