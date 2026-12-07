export type RoomDeliveryMode = "all" | "mentions";
export interface NetMember {
    roomId: string;
    peerId: string;
    agentRef: string;
    delivery: RoomDeliveryMode;
    joinedAt: string;
    ackedUpTo: number;
}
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
    /** Records a leave: the member row goes and the pair can never come back without a new invite and approval. */
    leave(roomId: string, peerId: string, agentRef: string, now: Date): boolean;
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
