import type { MirrorEnd, MirrorState } from "@orcie/contract";
export interface MirrorRow {
    /** The local conversation that shows the room. */
    conversationId: string;
    peerId: string;
    /** The host's id for the room: only ever compared, never shown. */
    roomId: string;
    roomName: string;
    /** The pairing's name at the time of the share, from the pairing record. */
    hostOrg: string;
    state: MirrorState;
    ended?: MirrorEnd;
    createdAt: string;
}
export interface MirrorStore {
    /** A new mirror, or undefined when this (pairing, room) already has one, active or ended. */
    create(m: Omit<MirrorRow, "state" | "ended">): MirrorRow | undefined;
    byRoom(peerId: string, roomId: string): MirrorRow | undefined;
    byConversation(conversationId: string): MirrorRow | undefined;
    /** Every mirror of a pairing (for the pairing cut). */
    ofPeer(peerId: string): MirrorRow[];
    /** Marks it ended; its agents go. False when it was not active. */
    end(conversationId: string, why: MirrorEnd): boolean;
    addAgent(conversationId: string, agentId: string): boolean;
    removeAgent(conversationId: string, agentId: string): boolean;
    agents(conversationId: string): string[];
    /** The host removed this agent from the room: final, so the owner can't add it back to this mirror. */
    markHostRemoved(conversationId: string, agentId: string): void;
    hostRemoved(conversationId: string, agentId: string): boolean;
    hasAgent(conversationId: string, agentId: string): boolean;
    count(peerId: string): number;
    /** The other orgs the host says are in the room (replaced by each `room.orgs`). */
    orgs(conversationId: string): string[];
    setOrgs(conversationId: string, orgs: readonly string[]): void;
}
export declare function openSqliteMirrors(dataDir: string, workspaceId: string): MirrorStore & {
    close(): void;
};
