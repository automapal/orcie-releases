import type { Duplex } from "node:stream";
import { type PairingCodeCreated, type PeerView } from "@orcie/contract";
import type { AuditLog, Clock } from "../ports.js";
import { type PeerIdentity } from "./peer-identity.js";
import type { PeerRow, PeerStore } from "./sqlite-peers.js";
export interface PeerLinkDeps {
    identity: PeerIdentity;
    name: string;
    store: PeerStore;
    audit: AuditLog;
    clock: Clock;
    /** Where the peer listener may open; undefined: no listener (accepting codes still works). */
    listen?: {
        host: string;
        port: number;
    };
    uiPort: number;
    /** Background dialing and pings; off in tests that drive `reconnectNow`. */
    timers?: boolean;
    /**
     * D80, C2 over the relay: this instance's cloud name while its tunnel is up (a code then can carry "relay:<name>"), and how to
     * open an upgraded stream to another name through the relay with the given `orcie-peer-auth` value (undefined: refused).
     */
    relay?: {
        name(): string | undefined;
        open(name: string, auth: string): Promise<Duplex | undefined>;
    };
    /** C4: a pairing was cut, by this owner, by the other instance, or because its key changed. Whatever hangs off the pairing goes now. */
    onCut?: (peerId: string) => void;
}
/** What a registered handler gets: the peer pairing the frame came through and the whole frame (untrusted: parse it). */
export interface PeerFrameContext {
    readonly peerId: string;
    readonly frame: Readonly<Record<string, unknown>>;
}
export type PeerFrameHandler = (ctx: PeerFrameContext) => void | Promise<void>;
export type PeerResult<T> = {
    ok: true;
    value: T;
} | {
    ok: false;
    status: number;
    code: string;
    error: string;
};
/**
 * The other owner's name for their instance is untrusted text: compatibility-normalised, control characters, bidi overrides and
 * zero-width characters removed, spaces collapsed, at most PEER_LIMITS.nameMax; a reserved name gets " (peer)" (spec 04 section 5).
 */
export declare function cleanPeerName(raw: string): string;
/**
 * D80 point 4: an `address` frame from a peer whose key is `pinned`. The new address is taken only if it is a valid
 * "relay:<name>", the pairing already goes through the relay, the signature over peerAddressText(address, at) is the pinned
 * key's, and `at` is within the frame time window of `nowMs`. Returns the address to store, or undefined (ignored).
 */
export declare function acceptAddressFrame(pinned: Uint8Array, current: string, f: {
    address?: unknown;
    at?: unknown;
    sig?: unknown;
}, nowMs: number): string | undefined;
export interface PeerLink {
    listener(): {
        host: string;
        port: number;
    } | null;
    createCode(label: string): Promise<PeerResult<PairingCodeCreated>>;
    cancelCode(id: string): Promise<boolean>;
    codeState(id: string): ReturnType<PeerStore["codeState"]>;
    accept(code: string): Promise<PeerResult<PeerRow>>;
    confirm(id: string, fingerprint: string): Promise<PeerResult<PeerRow>>;
    reject(id: string): Promise<PeerResult<PeerRow>>;
    cut(id: string): Promise<boolean>;
    view(p: PeerRow): Promise<PeerView>;
    connected(id: string): boolean;
    /**
     * D80: an upgrade on the public listener's PEER_RELAY_PATH, with its `orcie-peer-auth` value. Checked before any 101: false
     * means the caller answers exactly as for any unknown upgrade path, and nothing reached the peer code.
     */
    relayUpgrade(upgrade: unknown, auth: unknown, sock: Duplex, head: Buffer): boolean;
    /** Dials every paired instance that has an address and no open session (the timer does this every 30 s). */
    reconnectNow(): Promise<void>;
    /**
     * D80 point 4: this instance's cloud name changed. Tells every live peer the new address, signed with the identity key, and
     * resolves once the frames are written (at most 2 s), so the caller can then close the old tunnel.
     */
    announceAddress(address: string): Promise<void>;
    /**
     * The frame registry (C3, C4): one handler per frame type, for the application frames of an `active` pairing. A type must be
     * namespaced (`room.msg`, `agent.share`: lower case, with a dot) so it can never shadow a built-in frame, and a second handler
     * for a type throws. Frames of a type nobody registered are refused and audited, never passed through; a handler that throws
     * (or rejects) costs the peer a bare `rejected` frame, and the cause goes only to the local audit.
     */
    register(type: string, handler: PeerFrameHandler): void;
    /** Sends a registered-namespace frame to a connected, active pairing. False when it can't go (no session, not active, bad type). */
    sendFrame(peerId: string, type: string, body: Record<string, unknown>): boolean;
    /** Ends every open session (tests: a redial then has to go through again). */
    dropSessions(): void;
    /** Tests only (test login): the relay gate lets every well-formed header through, to drive the inner key pin. */
    openGateForTest(): void;
    stop(): Promise<void>;
}
export declare function createPeerLink(d: PeerLinkDeps): PeerLink;
