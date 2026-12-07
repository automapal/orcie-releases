export declare const PEER_LIMITS: {
    readonly codeTtlMs: number;
    /** A frame's timestamp may differ from this server's clock (the test clock, in tests) by at most this much. */
    readonly clockSkewMs: number;
    readonly labelMax: 60;
    readonly nameMax: 60;
    readonly frameMaxBytes: number;
    readonly pendingCodesMax: 5;
    readonly peersMax: 50;
    /** POST /api/peers/accept attempts per minute, per instance. */
    readonly acceptsPerMinute: 10;
    /** A dial must finish the TLS handshake within this; a connection must send its first frame within this. */
    readonly handshakeMs: 5000;
    /** Open connections on the peer listener. */
    readonly maxConnections: 32;
    /** How long an ended code's state can still be read. */
    readonly codeStateKeepMs: number;
};
/** GET /api/peers/codes/:id. `spoiled`: a failed attempt (wrong or missing proof) used it up; `peerId` once `accepted`. */
export interface CodeStateView {
    readonly state: "waiting" | "accepted" | "expired" | "cancelled" | "spoiled";
    readonly expiresAt: string;
    readonly peerId?: string;
}
/** The pairing's lifecycle. `connected` and `lastSeenAt` say whether the peer is reachable right now. */
export type PeerState = "pending_confirm" | "active" | "cut";
export interface PeerView {
    readonly id: string;
    /** The other instance's id: hex of the first 16 bytes of SHA-256 over its Ed25519 public key. */
    readonly instanceId: string;
    /** The name the other owner gave their instance; plain text, at most PEER_LIMITS.nameMax. */
    readonly name: string;
    /** pairingFingerprint over both instances' keys, as the server computed it. The page only shows it. */
    readonly fingerprint: string;
    readonly state: PeerState;
    readonly confirmedByMe: boolean;
    readonly confirmedByPeer: boolean;
    /** A TLS session with the peer is open now. */
    readonly connected: boolean;
    readonly lastSeenAt?: string;
    readonly via: "direct" | "tunnel";
    /** host:port this side dials, or "" when only the peer dials in. */
    readonly address: string;
    readonly createdAt: string;
}
export interface PendingCodeView {
    readonly id: string;
    readonly label: string;
    readonly expiresAt: string;
}
export interface PeersView {
    readonly peers: readonly PeerView[];
    readonly codes: readonly PendingCodeView[];
}
export interface PeerListenerView {
    readonly listener: {
        readonly host: string;
        readonly port: number;
    } | null;
}
/** 201 from POST /api/peers/codes. `code` is a secret that works once: show it once, never store it, mask it in screenshots. */
export interface PairingCodeCreated {
    readonly id: string;
    readonly code: string;
    readonly expiresAt: string;
}
export type PeerRefusal = "bad_body" | "bad_code" | "code_expired" | "code_spoiled" | "peer_unreachable" | "already_paired" | "peer_refused" | "peer_closed" | "fingerprint_mismatch" | "too_many" | "not_found" | "no_listener";
export declare const PAIRING_CODE_PREFIX = "orcie-pair:1:";
export interface PairingCodeBody {
    readonly v: 1;
    /** The code's id on the creating side. */
    readonly c: string;
    /** The creating instance's id and name. */
    readonly i: string;
    readonly n: string;
    /** Its Ed25519 public key, raw 32 bytes, base64url. */
    readonly k: string;
    /** The address to dial: an IP literal and port, "100.64.0.7:7792" or "[fd7a::1]:7792"; or "relay:<cloud name>" (D80). */
    readonly a: string;
    /** One-time secret, 32 random bytes, base64url. */
    readonly s: string;
    /** Expiry, ISO 8601. */
    readonly e: string;
}
export declare const toBase64Url: (b: Uint8Array) => string;
export declare const fromBase64Url: (s: string) => Uint8Array | undefined;
/**
 * The peer address rules (D44, same as the external listener): an IP literal on loopback, a private network (10/8, 172.16/12,
 * 192.168/16), Tailscale (100.64/10) or IPv6 unique-local (fc00::/7) or ::1. Never 0.0.0.0, ::, link-local or public.
 */
export declare function allowedPeerHost(h: string): boolean;
export declare const isLoopbackHost: (h: string) => boolean;
/** "host:port" or "[v6]:port" with an allowed host and a port from 1 to 65535; undefined otherwise. */
export declare function parsePeerAddress(a: string): {
    host: string;
    port: number;
} | undefined;
export declare const PEER_RELAY_PATH = "/.orcie/peer";
export declare const PEER_RELAY_UPGRADE = "orcie-peer";
export declare const PEER_RELAY_AUTH_HEADER = "orcie-peer-auth";
/** How far a header's time may be from ours, and how long a nonce is remembered (longer than the window, as Disconnect's). */
export declare const PEER_RELAY_SKEW_MS: number;
export declare const PEER_RELAY_NONCE_KEEP_MS = 660000;
/** Wrong first-contact HMACs for one code, from any address, before the code is dead (D80, the lead's point 2). */
export declare const PEER_RELAY_PAIR_FAILS = 5;
/** "relay:<name>" with a valid cloud name, or undefined. */
export declare function parseRelayAddress(a: string): string | undefined;
export declare const isPeerAddress: (a: string) => boolean;
export declare const peerPairText: (codeId: string, ts: number, nonce: string, target: string) => string;
export declare const peerAddressText: (address: string, at: number) => string;
export declare const peerDialText: (ts: number, nonce: string, target: string) => string;
export type PeerRelayAuth = {
    readonly kind: "pair";
    readonly codeId: string;
    readonly ts: number;
    readonly nonce: string;
    readonly mac: Uint8Array;
} | {
    readonly kind: "key";
    readonly instanceId: string;
    readonly ts: number;
    readonly nonce: string;
    readonly sig: Uint8Array;
};
/** Parses the header's shape only (the caller checks time, nonce reuse and the MAC or signature). */
export declare function parsePeerRelayAuth(h: unknown): PeerRelayAuth | undefined;
export declare function encodePairingCode(body: PairingCodeBody): string;
/** Parses and checks a pasted or scanned code. Undefined for anything malformed; expiry is the caller's check. */
export declare function decodePairingCode(raw: string): PairingCodeBody | undefined;
export declare const FINGERPRINT_LABEL = "orcie-pair-v1";
/** An instance's id: hex of the first 16 bytes of SHA-256 over its raw 32-byte Ed25519 public key. */
export declare function instanceIdFor(key: Uint8Array): Promise<string>;
export declare function pairingFingerprint(keyA: Uint8Array, keyB: Uint8Array): Promise<string>;
export declare const PEER_EXPORTER_LABEL = "orcie-pair-v1";
export type PeerFrame = 
/** First frame from the accepting side on a pairing connection. `code` is the code id `c`, never the whole code (the secret
 * never crosses the wire); proof = HMAC-SHA256(secret, exportKeyingMaterial(label, 32, empty context)), base64url. Wrong,
 * missing or relayed: a `refused` frame, the connection closes and the code is spoiled. */
{
    readonly t: "bind";
    readonly seq: number;
    readonly ts: number;
    readonly code: string;
    readonly proof: string;
    readonly instanceId: string;
    readonly name: string;
} | {
    readonly t: "bound";
    readonly seq: number;
    readonly ts: number;
    readonly peerId: string;
}
/** The listener will not take this bind or hello; sent before it closes. For a hello from a key it has cut: "cut", and the
 * other side marks the pairing cut and stops dialing. */
 | {
    readonly t: "refused";
    readonly seq: number;
    readonly ts: number;
    readonly reason: "spoiled" | "used" | "expired" | "cancelled" | "unknown" | "already_paired" | "cut";
}
/** First frame on a later connection between paired instances (the pinned keys already authenticate it); `instanceId` must
 * equal instanceIdFor(the client certificate's key). */
 | {
    readonly t: "hello";
    readonly seq: number;
    readonly ts: number;
    readonly instanceId: string;
}
/** The sender's owner confirmed; `fingerprint` is what the sender computed. A different one keeps the pairing from activating. */
 | {
    readonly t: "confirm";
    readonly seq: number;
    readonly ts: number;
    readonly fingerprint: string;
} | {
    readonly t: "cut";
    readonly seq: number;
    readonly ts: number;
}
/** D80: the sender's cloud name changed; sent to live peers before its old tunnel closes. `sig` is the sender's Ed25519
 * signature (base64url) over peerAddressText(address, at); the receiver checks it against the pinned key. */
 | {
    readonly t: "address";
    readonly seq: number;
    readonly ts: number;
    readonly address: string;
    readonly at: number;
    readonly sig: string;
}
/** The answer to `address` (whether or not it was taken), so the sender knows the frame arrived before its tunnel closes. */
 | {
    readonly t: "address_ok";
    readonly seq: number;
    readonly ts: number;
}
/** The answer to a frame that was not taken, never carrying text from the failure: `of` is the type it answers (at most 40
 * characters of [a-z0-9._-]); `unknown`: no handler for that type; `failed`: its handler failed (the cause stays in the local audit). */
 | {
    readonly t: "rejected";
    readonly seq: number;
    readonly ts: number;
    readonly of: string;
    readonly reason: "unknown" | "failed";
} | {
    readonly t: "ping";
    readonly seq: number;
    readonly ts: number;
} | {
    readonly t: "pong";
    readonly seq: number;
    readonly ts: number;
};
