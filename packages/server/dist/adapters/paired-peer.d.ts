import type { PeerStore } from "./sqlite-peers.js";
type Paired = {
    name: string;
    publicKey: Uint8Array;
};
/** "conflict": another peer holds relay:<name> with a different key. "full": a new peer would pass PEER_LIMITS.peersMax. */
export declare function pairedPeerRefusal(s: PeerStore, p: Paired): "conflict" | "full" | undefined;
/** Adds the active peer unless one with this key (or instance id) exists. True when a row was added. */
export declare function addPairedPeer(s: PeerStore, p: Paired, at: Date): boolean;
export {};
