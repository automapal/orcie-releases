export type RoomDeliveryMode = "all" | "mentions";
export interface NetMember {
    roomId: string;
    peerId: string;
    agentRef: string; /** The name the other Orcie gave the agent: shown with the pairing's org label, never trusted for anything else. */
    name: string;
    delivery: RoomDeliveryMode;
    joinedAt: string;
    ackedUpTo: number;
}
/** The share of a room with a peer is a row in net_invites with this agent ref; the whole Orcie leaving is a net_left row with it. */
export declare const ORG_REF = "*";
export interface NetInvite {
    roomId: string;
    peerId: string;
    agentRef: string;
    delivery: RoomDeliveryMode;
    createdAt: string;
    expiresAt: string;
}
export type AddRefusal = "left" | "already_in" | "room_full" | "peer_full";
export interface NetRoomStore {
    addInvite(i: NetInvite): void;
    /** The pending invite for this exact room, peer and agent that has not expired. */
    invite(roomId: string, peerId: string, agentRef: string, now: Date): NetInvite | undefined;
    dropInvite(roomId: string, peerId: string, agentRef: string): void;
    /** Adds an agent to a room: refused after a leave (final), twice, past 10 remote agents in the room or 50 rooms for the peer. */
    addMember(m: Omit<NetMember, "ackedUpTo">, limits: {
        agentsPerRoom: number;
        roomsPerPeer: number;
    }): {
        ok: true;
    } | {
        ok: false;
        reason: AddRefusal;
    };
    member(roomId: string, peerId: string, agentRef: string): NetMember | undefined;
    members(roomId: string): NetMember[];
    /** The pairing took its own agent out (its owner's choice, not final): the member row goes and nothing is recorded, so the
     *  same pairing may add it again. A host removal or a leave uses `leave`, which is final. */
    drop(roomId: string, peerId: string, agentRef: string): boolean;
    /** Records a leave: the member row goes and the pair can never come back without a new invite and approval. */
    leave(roomId: string, peerId: string, agentRef: string, now: Date): boolean;
    /** The whole peer leaves (or is removed from) this room: its agents and its share go, and it cannot add agents again. */
    leaveOrg(roomId: string, peerId: string, now: Date): number;
    /** The peers this room is shared with (the host's own act, not yet left, not expired). */
    sharedWith(roomId: string, now: Date): string[];
    hasLeft(roomId: string, peerId: string, agentRef: string): boolean;
    /** Raises the acked position of a member; a lower number never lowers it. False when the member does not exist. */
    ack(roomId: string, peerId: string, agentRef: string, upTo: number): boolean;
    /** A cut pairing: every membership and invite of the peer goes. Left pairs stay (they only ever refuse). */
    removePeer(peerId: string): number;
    roomsOfPeer(peerId: string): number;
}
export declare function openSqliteNetRooms(dataDir: string, workspaceId: string): NetRoomStore & {
    close(): void;
};
