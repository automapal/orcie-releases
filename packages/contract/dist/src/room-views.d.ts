/** Where a mirror stands. `ended` covers the host removing this Orcie, archiving or deleting the room, and the pairing being cut. */
export type MirrorState = "active" | "ended";
/** Why a mirror ended, for the line under its title. */
export type MirrorEnd = "left" | "removed" | "room_ended" | "pairing_cut";
/** On a ConversationView of kind "room" in the guest's own list, never on the host's: this room lives on another Orcie. */
export interface MirrorInfo {
    /** The host's org label, stamped from the pairing record, never from a frame. */
    readonly hostOrg: string;
    readonly state: MirrorState;
    /** Set when `state` is "ended". */
    readonly ended?: MirrorEnd;
    /** The guest's own agents in this room, by id and name. Only the guest's owner sees this (the mirror is owner-only). */
    readonly agents: readonly {
        readonly agentId: string;
        readonly name: string;
    }[];
}
/** On the host owner's view of a room it has shared. Members and viewers never get it (they see remote agents only as message senders). */
export interface SharedWithView {
    readonly peerId: string;
    /** From the pairing record. */
    readonly org: string;
}
/** A remote agent in the host's room, owner's view only. `agentId` is the guest's own id for it, used only in the remove route. */
export interface RemoteMemberView {
    readonly peerId: string;
    readonly agentId: string;
    /** Cleaned like any display name (spec 04 section 5). */
    readonly name: string;
    readonly org: string;
}
export interface SharePeerBody {
    readonly peerId: string;
}
export interface MirrorAddAgentBody {
    readonly agentId: string;
}
export type MirrorLeaveBody = Record<string, never>;
/** 409 codes. Everything that would reveal existence is a 404 instead (see the header). */
export type RoomRouteRefusal = 
/** POST …/peers for an Orcie already in the room. */
"already_shared"
/** Over ROOM_LIMITS: Orcies per room, rooms per peer, or remote agents per room. */
 | "limit"
/** The room is archived; nothing new is shared from it. */
 | "archived"
/** A mirror that has ended takes no more adds. */
 | "mirror_ended"
/** The agent is already in that mirror. */
 | "already_added"
/** The host removed this agent from that room, which is final; the guest's own remove is not. */
 | "agent_removed"
/** The other Orcie can't be reached right now; nothing was changed on either side. */
 | "peer_unreachable"
/** D105, the guest owner's post: the host didn't answer (unreachable, or no answer in time); nothing was stored here. */
 | "host_unreachable"
/** D105: the host refused the post: over its 20 a minute for this Orcie. Nothing was stored here. */
 | "room_post_rate"
/** D105: the host refused the post: the room is no longer shared with this Orcie. Nothing was stored here. */
 | "not_shared"
/** D119: the agent is set to "Don't add to shared rooms" (or, for POST …/peers, one of the room's agents is); see AgentNotShareable. */
 | "agent_not_shareable";
/** Strict body checks: exactly these keys, ids in the contract's id alphabet. Anything else is a 400. */
export declare function parseSharePeerBody(v: unknown): SharePeerBody | undefined;
export declare function parseMirrorAddAgentBody(v: unknown): MirrorAddAgentBody | undefined;
export declare function parseMirrorLeaveBody(v: unknown): MirrorLeaveBody | undefined;
