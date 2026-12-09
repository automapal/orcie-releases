import { type RoomPostResult, type RoomSender } from "@orcie/contract";
import type { PeerLink } from "../adapters/peer-link.js";
import type { NetRoomStore } from "../adapters/sqlite-netrooms.js";
import { type RoomReceiver, type RoomReceiverDeps } from "./room-receiver.js";
/** What this instance does as the guest of a room another Orcie hosts. All of them get frames that passed the strict parse on an active pairing. */
export interface GuestHooks {
    /** The host shared a room: create the mirror and the notice. Nothing runs. */
    invited(r: {
        peerId: string;
        org: string;
        roomId: string;
        roomName: string;
        orgs: readonly string[];
    }): void | Promise<void>;
    /** A room message from the host (already refused if the room is not a mirror here or the sender claims this Orcie's own org). */
    msg(r: {
        peerId: string;
        org: string;
        roomId: string;
        roomSeq: number;
        sender: RoomSender;
        text: string;
        parentSeq?: number;
        wake: readonly string[];
    }): void | Promise<void>;
    /** The host removed one agent (agentId) or this whole Orcie from the room. */
    ended(r: {
        peerId: string;
        org: string;
        roomId: string;
        agentId?: string;
    }): void | Promise<void>;
    /** D105: the host's answer to our owner's room.post (already refused if the room is not a mirror of this pairing). */
    postResult(r: {
        peerId: string;
        roomId: string;
        postId: string;
        result: RoomPostResult;
    }): void;
    /** The host shared the room with one more Orcie (step 33): the full list of the other orgs in it, in the host's words. */
    orgs(r: {
        peerId: string;
        org: string;
        roomId: string;
        orgs: readonly string[];
    }): void | Promise<void>;
}
export interface RoomLinkDeps {
    peers: Pick<PeerLink, "register" | "sendFrame">;
    store: NetRoomStore;
    /** The pairing as this instance's own record has it. */
    peer: RoomReceiverDeps["peer"];
    audit: RoomReceiverDeps["audit"];
    now: () => Date;
    /** This instance's own name as the others see it: a `room.msg` that claims it as the sender is refused. */
    selfOrg(): string;
    /** Whether `roomId` is a mirror of a room this pairing hosts. */
    isMirror(roomId: string, peerId: string): boolean;
    host: NonNullable<RoomReceiverDeps["hooks"]>;
    guest: GuestHooks;
}
export interface RoomLink {
    readonly receiver: RoomReceiver;
    sendOrgs(peerId: string, r: {
        roomId: string;
        orgs: readonly string[];
    }): boolean;
    sendInvite(peerId: string, r: {
        roomId: string;
        roomName: string;
        orgs: readonly string[];
    }): boolean;
    sendAgents(peerId: string, roomId: string, r: {
        add?: readonly {
            agentId: string;
            displayName: string;
        }[];
        remove?: readonly string[];
    }): boolean;
    sendLeave(peerId: string, roomId: string, agentId?: string): boolean;
    sendReply(peerId: string, r: {
        roomId: string;
        agentId: string;
        text: string;
        inReplyTo: number;
        parentSeq?: number;
    }): boolean;
    sendMsg(peerId: string, r: {
        roomId: string;
        roomSeq: number;
        sender: RoomSender;
        text: string;
        parentSeq?: number;
        wake: readonly string[];
    }): boolean;
    /** A pairing was cut: the host side forgets its memberships and shares; the guest side marks every mirror ended (the caller does that). */
    peerCut(peerId: string): void;
}
/** A label the strict parse accepts: NFC, no control, format or separator characters, at most 60 characters. Never empty. */
export declare const roomLabel: (raw: string, fallback?: string) => string;
/** Message text the strict parse accepts: control characters (but not newline or tab), line and paragraph separators, BOM, tag characters and bidi embeddings or overrides removed; at most 8000 characters. */
export declare const roomText: (raw: string) => string;
export declare function createRoomLink(d: RoomLinkDeps): RoomLink;
