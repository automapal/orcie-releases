import { type RoomRouteRefusal, type MirrorInfo } from "@orcie/contract";
import { type GuestHooks } from "./room-link.js";
import type { MirrorStore } from "../adapters/sqlite-mirrors.js";
export interface RoomGuestDeps {
    store: MirrorStore;
    /** The pairing as this Orcie's own record has it. Only an active pairing's frames are acted on. */
    peer(id: string): {
        state: string;
        name: string;
    } | undefined;
    /** This Orcie's own agent, if it is one that can work (not retired). */
    ownAgent(agentId: string): {
        name: string;
    } | undefined;
    /** Makes the local, owner-only conversation that shows the room; returns its id. */
    createMirrorConversation(title: string): string;
    /** The Needs-you item: a platform `fyi` request "Shared room from <org>", pointing at the mirror. */
    notify(r: {
        conversationId: string;
        hostOrg: string;
        roomName: string;
    }): void;
    /** Shows a host message in the mirror (stored tainted: it is another Orcie's text). */
    show(r: {
        conversationId: string;
        peerId: string;
        roomSeq: number;
        sender: {
            org: string;
            displayName: string;
            kind: "person" | "agent";
        };
        text: string;
        parentSeq?: number;
    }): void;
    /** Starts the guest turn for these of the owner's own agents (the gated, tainted turn). Left out until it ships: then nothing runs. */
    turn?(r: {
        conversationId: string;
        peerId: string;
        roomId: string;
        agentIds: readonly string[];
        text: string;
        hostOrg: string;
        roomSeq: number;
        parentSeq?: number;
    }): void;
    /** Step 33: the Needs-you notice that the host shared the room with one more org (Leave is on the mirror). */
    notifyOrgAdded(r: {
        conversationId: string;
        roomId: string;
        roomName: string;
        hostOrg: string;
        newOrg: string;
    }): void;
    /** This Orcie's own org name, never listed as "added". */
    selfOrg(): string;
    /** A system line in the mirror ("<agent> was removed by <org>", "Removed by <org>", "Pairing cut"). */
    notice(conversationId: string, text: string): void;
    send(peerId: string, type: string, body: Record<string, unknown>): boolean;
    audit(kind: string, detail: string): void;
    now(): Date;
    /** D105: a new id for one room.post (the id alphabet). */
    newPostId?(): string;
    /** D105: how long the owner's post waits for the host's answer before it counts as host_unreachable (default 10 s). */
    postTimeoutMs?: number | (() => number);
}
export type GuestResult = {
    ok: true;
} | {
    ok: false;
    status: 404 | 409;
    code: "not_found" | RoomRouteRefusal;
};
export interface RoomGuest {
    /** room-link.ts's guest hooks: they only get frames that passed the strict parse on an active pairing, with the org from it. */
    readonly hooks: GuestHooks;
    /** For room-link.ts: this (room, pairing) is a mirror here, active or ended, so its frames are the guest's to judge. */
    isMirror(roomId: string, peerId: string): boolean;
    /** The view field for a conversation, or undefined when it is not a mirror. */
    view(conversationId: string): MirrorInfo | undefined;
    addAgent(conversationId: string, agentId: string): GuestResult;
    removeAgent(conversationId: string, agentId: string): GuestResult;
    leave(conversationId: string): GuestResult;
    /** A cut pairing ends every mirror of it, with no frame needed. */
    peerCut(peerId: string): void;
    /**
     * C4 guest turns: one of our agents posted in a mirror. If the host woke it there, the text goes back as a room.reply answering the
     * host message that woke it last. False (nothing sent) for anything else: not a mirror, an ended one, an agent not added or never
     * woken there, or the host can't be reached.
     */
    agentPosted(conversationId: string, agentId: string, text: string): boolean;
    /**
     * The router's turn in a mirror starts and ends. A host wake allows the answers of the turns that start after it, until one of them
     * ends; a wake that arrived during that turn stays for the next one (QA on dea83fdb: no stale wake lets a later turn answer).
     */
    turnStarted(conversationId: string, agentId: string): void;
    turnEnded(conversationId: string, agentId: string): void;
    /** Every agent the owner added to this mirror while it is active ([] otherwise): the agents a guest turn can run for. */
    activeAgents(conversationId: string): readonly string[];
    /**
     * D105 (lead: option a): this Orcie's owner posts in a mirror. The host is sent room.post and answers with room.post_result; only
     * when it stored the post (accepted) is the owner's line stored here (`storeLine`) and are the owner's own added agents woken, as
     * the host's message wakes them (the same guest turn); their answers go back as room.reply. Refused, unreachable or no answer in
     * time: nothing is stored here and nobody wakes.
     */
    post(conversationId: string, text: string, storeLine: () => void, postId?: string, name?: string): Promise<GuestResult>;
}
export declare function createRoomGuest(d: RoomGuestDeps): RoomGuest;
