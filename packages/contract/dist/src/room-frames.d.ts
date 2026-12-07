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
    readonly roomsPerPeer: 50;
    /** `room.reply` frames per peer per minute; the 61st is refused. */
    readonly repliesPerMinute: 60;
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
export type RoomDelivery = "all" | "mentions";
export type RoomSender = {
    readonly org: string;
    readonly displayName: string;
    readonly kind: "person" | "agent";
};
export type RoomFrame = (Base & {
    readonly t: "room.invite";
    readonly roomId: string;
    readonly roomName: string;
    readonly agentId: string;
    readonly delivery: RoomDelivery;
    readonly orgs: readonly string[];
}) | (Base & {
    readonly t: "room.invite.answer";
    readonly roomId: string;
    readonly agentId: string;
    readonly accept: boolean;
}) | (Base & {
    readonly t: "room.msg";
    readonly roomId: string;
    readonly roomSeq: number;
    readonly sender: RoomSender;
    readonly text: string;
    readonly parentSeq?: number;
    readonly wake: boolean;
}) | (Base & {
    readonly t: "room.reply";
    readonly roomId: string;
    readonly agentId: string;
    readonly text: string;
    readonly inReplyTo: number;
    readonly parentSeq?: number;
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
    readonly agentId: string;
});
export type RoomFrameType = RoomFrame["t"];
export declare const ROOM_FRAME_TYPES: readonly RoomFrameType[];
export declare const isRoomFrameType: (t: unknown) => t is RoomFrameType;
/** What two labels are compared by: NFC, case-folded. */
export declare const labelKey: (s: string) => string;
/**
 * The strict check of one room frame as it came off the wire (already JSON-parsed). Anything not exactly a frame of
 * docs/design/c4-rooms.md section 2 is `undefined`: an unknown type, a missing, extra or mistyped field, an over-long or
 * control-character text, a frame over ROOM_LIMITS.frameMaxBytes. The caller then refuses and audits it.
 */
export declare function parseRoomFrame(raw: unknown): RoomFrame | undefined;
export {};
