import type { GenFile, GenMessage } from "@bufbuild/protobuf/codegenv2";
import type { ThreadSummary, ThreadSummaryJson } from "./conversations_pb.js";
import type { MessageMemberView, MessageMemberViewJson, MessageOwnerView, MessageOwnerViewJson } from "./messages_pb.js";
import type { Message } from "@bufbuild/protobuf";
/**
 * Describes the file orcie/v1/events.proto.
 */
export declare const file_orcie_v1_events: GenFile;
/**
 * What members and viewers receive; it cannot hold an owner view.
 *
 * @generated from message orcie.v1.MemberStreamEvent
 */
export type MemberStreamEvent = Message<"orcie.v1.MemberStreamEvent"> & {
    /**
     * @generated from field: uint32 id = 1;
     */
    id: number;
    /**
     * @generated from field: string type = 2;
     */
    type: string;
    /**
     * @generated from field: optional orcie.v1.MessageMemberView message = 3;
     */
    message?: MessageMemberView | undefined;
    /**
     * For a reply: the parent and its updated count.
     *
     * @generated from field: optional orcie.v1.ThreadSummary thread = 4;
     */
    thread?: ThreadSummary | undefined;
    /**
     * @generated from field: optional string conversation_id = 5;
     */
    conversationId?: string | undefined;
    /**
     * @generated from field: optional uint32 unread = 6;
     */
    unread?: number | undefined;
    /**
     * @generated from field: optional string agent_id = 7;
     */
    agentId?: string | undefined;
    /**
     * @generated from field: optional string status = 8;
     */
    status?: string | undefined;
    /**
     * Typing indicator on or off.
     *
     * @generated from field: optional bool on = 9;
     */
    on?: boolean | undefined;
};
/**
 * What members and viewers receive; it cannot hold an owner view.
 *
 * @generated from message orcie.v1.MemberStreamEvent
 */
export type MemberStreamEventJson = {
    /**
     * @generated from field: uint32 id = 1;
     */
    id?: number;
    /**
     * @generated from field: string type = 2;
     */
    type?: string;
    /**
     * @generated from field: optional orcie.v1.MessageMemberView message = 3;
     */
    message?: MessageMemberViewJson;
    /**
     * For a reply: the parent and its updated count.
     *
     * @generated from field: optional orcie.v1.ThreadSummary thread = 4;
     */
    thread?: ThreadSummaryJson;
    /**
     * @generated from field: optional string conversation_id = 5;
     */
    conversationId?: string;
    /**
     * @generated from field: optional uint32 unread = 6;
     */
    unread?: number;
    /**
     * @generated from field: optional string agent_id = 7;
     */
    agentId?: string;
    /**
     * @generated from field: optional string status = 8;
     */
    status?: string;
    /**
     * Typing indicator on or off.
     *
     * @generated from field: optional bool on = 9;
     */
    on?: boolean;
};
/**
 * Describes the message orcie.v1.MemberStreamEvent.
 * Use `create(MemberStreamEventSchema)` to create a new message.
 */
export declare const MemberStreamEventSchema: GenMessage<MemberStreamEvent, {
    jsonType: MemberStreamEventJson;
}>;
/**
 * Owner stream.
 *
 * @generated from message orcie.v1.OwnerStreamEvent
 */
export type OwnerStreamEvent = Message<"orcie.v1.OwnerStreamEvent"> & {
    /**
     * @generated from field: uint32 id = 1;
     */
    id: number;
    /**
     * @generated from field: string type = 2;
     */
    type: string;
    /**
     * @generated from field: optional orcie.v1.MessageOwnerView message = 3;
     */
    message?: MessageOwnerView | undefined;
    /**
     * @generated from field: optional orcie.v1.ThreadSummary thread = 4;
     */
    thread?: ThreadSummary | undefined;
    /**
     * @generated from field: optional string conversation_id = 5;
     */
    conversationId?: string | undefined;
    /**
     * @generated from field: optional uint32 unread = 6;
     */
    unread?: number | undefined;
    /**
     * @generated from field: optional string agent_id = 7;
     */
    agentId?: string | undefined;
    /**
     * @generated from field: optional string status = 8;
     */
    status?: string | undefined;
    /**
     * @generated from field: optional bool on = 9;
     */
    on?: boolean | undefined;
};
/**
 * Owner stream.
 *
 * @generated from message orcie.v1.OwnerStreamEvent
 */
export type OwnerStreamEventJson = {
    /**
     * @generated from field: uint32 id = 1;
     */
    id?: number;
    /**
     * @generated from field: string type = 2;
     */
    type?: string;
    /**
     * @generated from field: optional orcie.v1.MessageOwnerView message = 3;
     */
    message?: MessageOwnerViewJson;
    /**
     * @generated from field: optional orcie.v1.ThreadSummary thread = 4;
     */
    thread?: ThreadSummaryJson;
    /**
     * @generated from field: optional string conversation_id = 5;
     */
    conversationId?: string;
    /**
     * @generated from field: optional uint32 unread = 6;
     */
    unread?: number;
    /**
     * @generated from field: optional string agent_id = 7;
     */
    agentId?: string;
    /**
     * @generated from field: optional string status = 8;
     */
    status?: string;
    /**
     * @generated from field: optional bool on = 9;
     */
    on?: boolean;
};
/**
 * Describes the message orcie.v1.OwnerStreamEvent.
 * Use `create(OwnerStreamEventSchema)` to create a new message.
 */
export declare const OwnerStreamEventSchema: GenMessage<OwnerStreamEvent, {
    jsonType: OwnerStreamEventJson;
}>;
