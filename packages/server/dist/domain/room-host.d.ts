import { type RemoteMemberView, type RoomRouteRefusal, type SharedWithView } from "@orcie/contract";
import { type NetRoomStore } from "../adapters/sqlite-netrooms.js";
export interface RoomHostDeps {
    store: NetRoomStore;
    /** The room as the owner sees it, if it is a room of this Orcie (not a DM, agent chat or mirror). */
    room(conversationId: string): {
        name: string;
        archived: boolean;
    } | undefined;
    peer(id: string): {
        state: string;
        name: string;
    } | undefined;
    send(peerId: string, type: string, body: Record<string, unknown>): boolean;
    audit(kind: string, detail: string): void;
    now(): Date;
}
export type HostResult = {
    ok: true;
} | {
    ok: false;
    status: 404 | 409;
    code: "not_found" | RoomRouteRefusal;
};
export interface RoomHost {
    share(conversationId: string, peerId: string): HostResult;
    removePeer(conversationId: string, peerId: string): HostResult;
    removeAgent(conversationId: string, peerId: string, agentId: string): HostResult;
    /** The other Orcie added its first agent: its share no longer lapses. Wire to the receiver's `joined` hook. */
    accepted(conversationId: string, peerId: string): void;
    /** The owner's view fields; never put them in a member's or viewer's view. */
    view(conversationId: string): {
        sharedWith: SharedWithView[];
        remoteMembers: RemoteMemberView[];
    };
}
export declare function createRoomHost(d: RoomHostDeps): RoomHost;
