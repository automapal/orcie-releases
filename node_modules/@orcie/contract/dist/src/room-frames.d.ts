export declare const ROOM_LIMITS: {
    /** A room frame, as serialized JSON, in bytes. */
    readonly frameMaxBytes: number;
    /** Message text, in characters (well inside the frame limit even when every character is multi-byte). */
    readonly textMax: 8000;
    readonly idMax: 100;
    readonly nameMax: 100;
    /** Display names and org labels. */
    readonly labelMax: 60;
    readonly orgsMax: 20;
    readonly remoteAgentsPerRoom: 10;
    /** Agent adds and removes per peer per hour. */
    readonly agentChangesPerHour: 30;
    /** Agents added or removed in one `room.agents` frame. */
    readonly agentsPerFrame: 10;
    readonly roomsPerPeer: 50;
    /** `room.reply` frames per peer per minute; the 21st is refused. */
    readonly repliesPerMinute: 20;
    /** D105: `room.post` frames (the guest owner's own posts) per peer per minute, a cap of their own; the 21st is refused. */
    readonly postsPerMinute: 20;
    /** What the host keeps for a peer that has not acked, and for how long. */
    readonly resendMaxBytes: number;
    readonly resendMaxMs: number;
    /** An invite that is not answered. */
    readonly inviteTtlMs: number;
};
type Base = {
    readonly seq: number;
    readonly ts: number;
};
export type RoomAgent = {
    readonly agentId: string;
    readonly displayName: string;
};
export type RoomSender = {
    readonly org: string;
    readonly displayName: string;
    readonly kind: "person" | "agent";
};
export type RoomFrame = (Base & {
    readonly t: "room.invite";
    readonly roomId: string;
    readonly roomName: string;
    readonly orgs: readonly string[];
}) | (Base & {
    readonly t: "room.agents";
    readonly roomId: string;
    readonly add?: readonly RoomAgent[];
    readonly remove?: readonly string[];
}) | (Base & {
    readonly t: "room.msg";
    readonly roomId: string;
    readonly roomSeq: number;
    readonly sender: RoomSender;
    readonly text: string;
    readonly parentSeq?: number;
    readonly wake: readonly string[];
}) | (Base & {
    readonly t: "room.reply";
    readonly roomId: string;
    readonly agentId: string;
    readonly text: string;
    readonly inReplyTo: number;
    readonly parentSeq?: number;
})
/** D105: the guest owner's own message in a room the host shares with it (guest -> host); `postId` is the guest's, for the answer. */
 | (Base & {
    readonly t: "room.post";
    readonly roomId: string;
    readonly postId: string;
    readonly text: string;
    readonly parentSeq?: number; /** The guest owner's display name, if set; the host falls back to "Owner". */
    readonly name?: string;
})
/** D105: the host's answer to one `room.post` (host -> guest): stored, or refused with the reason. */
 | (Base & {
    readonly t: "room.post_result";
    readonly roomId: string;
    readonly postId: string;
    readonly result: RoomPostResult;
}) | (Base & {
    readonly t: "room.ack";
    readonly roomId: string;
    readonly upTo: number;
}) | (Base & {
    readonly t: "room.orgs";
    readonly roomId: string;
    readonly orgs: readonly string[];
}) | (Base & {
    readonly t: "room.leave";
    readonly roomId: string;
    readonly agentId?: string;
});
export type RoomPostResult = "accepted" | "room_post_rate" | "not_shared";
export declare const ROOM_POST_RESULTS: readonly RoomPostResult[];
export type RoomFrameType = RoomFrame["t"];
export declare const ROOM_FRAME_TYPES: readonly RoomFrameType[];
export declare const isRoomFrameType: (t: unknown) => t is RoomFrameType;
/** What two labels are compared by: NFC, case-folded. */
export declare const labelKey: (s: string) => string;
/** A display name or org label as the strict parse takes it (D105: also the owner's "Your name in shared rooms"). */
export declare const isRoomLabel: (v: unknown) => v is string;
/**
 * The strict check of one room frame as it came off the wire (already JSON-parsed). Anything not exactly a frame of
 * docs/design/c4-rooms.md section 2 is `undefined`: an unknown type, a missing, extra or mistyped field, an over-long or
 * control-character text, a frame over ROOM_LIMITS.frameMaxBytes. The caller then refuses and audits it.
 */
export declare function parseRoomFrame(raw: unknown): RoomFrame | undefined;
export {};
