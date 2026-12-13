import { type RoomPostResult } from "@orcie/contract";
import type { PeerFrameHandler } from "../adapters/peer-link.js";
import { type NetRoomStore } from "../adapters/sqlite-netrooms.js";
export interface RoomReceiverDeps {
    store: NetRoomStore;
    /** The pairing as the host's own record has it. Only an active pairing's frames are acted on. */
    peer(id: string): {
        state: string;
        name: string;
    } | undefined;
    audit(kind: string, detail: string): void;
    now(): Date;
    /** D105: the host's answer to a `room.post` (room.post_result), sent on the pairing it came on. */
    answer?(peerId: string, r: {
        roomId: string;
        postId: string;
        result: RoomPostResult;
    }): void;
    hooks?: {
        /** A reply from an agent that is in the room. `org` is the pairing's name. Delivery (posting) is the next part. */
        reply?(r: {
            peerId: string;
            org: string;
            roomId: string;
            agentRef: string;
            text: string;
            inReplyTo: number;
            parentSeq?: number;
        }): void | Promise<void>;
        joined?(r: {
            peerId: string;
            org: string;
            roomId: string;
            agentRef: string;
            name: string;
        }): void;
        left?(r: {
            peerId: string;
            org: string;
            roomId: string;
            agentRef: string;
            name: string;
        }): void;
        /** D105: the guest owner's own post. `org` is the pairing's name; the person is that org's, never a name from the frame. True: stored. */
        post?(r: {
            peerId: string;
            org: string;
            roomId: string;
            postId: string;
            text: string;
            parentSeq?: number;
            name?: string;
        }): boolean | Promise<boolean>;
    };
}
export interface RoomReceiver {
    /** One handler per frame type a guest may send. */
    readonly handlers: Readonly<Record<"room.reply" | "room.post" | "room.leave" | "room.agents" | "room.ack", PeerFrameHandler>>;
    /** A pairing was cut: its memberships and pending invites go, and its reply count is forgotten. */
    peerCut(peerId: string): void;
}
export declare function createRoomReceiver(d: RoomReceiverDeps): RoomReceiver;
