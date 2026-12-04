import type { GenFile, GenMessage } from "@bufbuild/protobuf/codegenv2";
import type { UploadResponse, UploadResponseJson } from "./files_pb.js";
import type { Message } from "@bufbuild/protobuf";
/**
 * Describes the file orcie/v1/messages.proto.
 */
export declare const file_orcie_v1_messages: GenFile;
/**
 * What members and viewers receive. It cannot carry owner-only data by construction: no taint flag,
 * no work log, and only notice codes a member may see (spec 04 section 5, ARCHITECTURE section 10).
 *
 * @generated from message orcie.v1.MessageMemberView
 */
export type MessageMemberView = Message<"orcie.v1.MessageMemberView"> & {
    /**
     * @generated from field: string conversation_id = 1;
     */
    conversationId: string;
    /**
     * @generated from field: uint32 seq = 2;
     */
    seq: number;
    /**
     * @generated from field: string sender_id = 3;
     */
    senderId: string;
    /**
     * Server-sanitized display name; clients render it as plain text.
     *
     * @generated from field: string sender_name = 4;
     */
    senderName: string;
    /**
     * @generated from field: string sender_role = 5;
     */
    senderRole: string;
    /**
     * Raw markdown; never HTML.
     *
     * @generated from field: string text = 6;
     */
    text: string;
    /**
     * @generated from field: string created_at = 7;
     */
    createdAt: string;
    /**
     * Echo of the reader's own send only.
     *
     * @generated from field: optional string client_message_id = 8;
     */
    clientMessageId?: string | undefined;
    /**
     * Platform notice on a system message. Owner-only codes are never sent to members.
     *
     * @generated from field: optional string notice_code = 9;
     */
    noticeCode?: string | undefined;
    /**
     * @generated from field: repeated orcie.v1.UploadResponse attachments = 10;
     */
    attachments: UploadResponse[];
    /**
     * @generated from field: optional uint32 parent_seq = 11;
     */
    parentSeq?: number | undefined;
    /**
     * @generated from field: optional uint32 reply_count = 12;
     */
    replyCount?: number | undefined;
    /**
     * @generated from field: optional string last_reply_at = 13;
     */
    lastReplyAt?: string | undefined;
};
/**
 * What members and viewers receive. It cannot carry owner-only data by construction: no taint flag,
 * no work log, and only notice codes a member may see (spec 04 section 5, ARCHITECTURE section 10).
 *
 * @generated from message orcie.v1.MessageMemberView
 */
export type MessageMemberViewJson = {
    /**
     * @generated from field: string conversation_id = 1;
     */
    conversationId?: string;
    /**
     * @generated from field: uint32 seq = 2;
     */
    seq?: number;
    /**
     * @generated from field: string sender_id = 3;
     */
    senderId?: string;
    /**
     * Server-sanitized display name; clients render it as plain text.
     *
     * @generated from field: string sender_name = 4;
     */
    senderName?: string;
    /**
     * @generated from field: string sender_role = 5;
     */
    senderRole?: string;
    /**
     * Raw markdown; never HTML.
     *
     * @generated from field: string text = 6;
     */
    text?: string;
    /**
     * @generated from field: string created_at = 7;
     */
    createdAt?: string;
    /**
     * Echo of the reader's own send only.
     *
     * @generated from field: optional string client_message_id = 8;
     */
    clientMessageId?: string;
    /**
     * Platform notice on a system message. Owner-only codes are never sent to members.
     *
     * @generated from field: optional string notice_code = 9;
     */
    noticeCode?: string;
    /**
     * @generated from field: repeated orcie.v1.UploadResponse attachments = 10;
     */
    attachments?: UploadResponseJson[];
    /**
     * @generated from field: optional uint32 parent_seq = 11;
     */
    parentSeq?: number;
    /**
     * @generated from field: optional uint32 reply_count = 12;
     */
    replyCount?: number;
    /**
     * @generated from field: optional string last_reply_at = 13;
     */
    lastReplyAt?: string;
};
/**
 * Describes the message orcie.v1.MessageMemberView.
 * Use `create(MessageMemberViewSchema)` to create a new message.
 */
export declare const MessageMemberViewSchema: GenMessage<MessageMemberView, {
    jsonType: MessageMemberViewJson;
}>;
/**
 * Owner views only.
 *
 * @generated from message orcie.v1.MessageOwnerView
 */
export type MessageOwnerView = Message<"orcie.v1.MessageOwnerView"> & {
    /**
     * @generated from field: string conversation_id = 1;
     */
    conversationId: string;
    /**
     * @generated from field: uint32 seq = 2;
     */
    seq: number;
    /**
     * @generated from field: string sender_id = 3;
     */
    senderId: string;
    /**
     * @generated from field: string sender_name = 4;
     */
    senderName: string;
    /**
     * @generated from field: string sender_role = 5;
     */
    senderRole: string;
    /**
     * @generated from field: string text = 6;
     */
    text: string;
    /**
     * @generated from field: string created_at = 7;
     */
    createdAt: string;
    /**
     * @generated from field: optional string client_message_id = 8;
     */
    clientMessageId?: string | undefined;
    /**
     * @generated from field: optional string notice_code = 9;
     */
    noticeCode?: string | undefined;
    /**
     * @generated from field: repeated orcie.v1.UploadResponse attachments = 10;
     */
    attachments: UploadResponse[];
    /**
     * @generated from field: optional uint32 parent_seq = 11;
     */
    parentSeq?: number | undefined;
    /**
     * @generated from field: optional uint32 reply_count = 12;
     */
    replyCount?: number | undefined;
    /**
     * @generated from field: optional string last_reply_at = 13;
     */
    lastReplyAt?: string | undefined;
    /**
     * Set when a member influenced the message (spec 04 section 5).
     *
     * @generated from field: optional bool tainted = 14;
     */
    tainted?: boolean | undefined;
    /**
     * Agent narration and tool calls, shown collapsed. Can hold secrets.
     *
     * @generated from field: repeated orcie.v1.WorkLogEntry work_log = 15;
     */
    workLog: WorkLogEntry[];
};
/**
 * Owner views only.
 *
 * @generated from message orcie.v1.MessageOwnerView
 */
export type MessageOwnerViewJson = {
    /**
     * @generated from field: string conversation_id = 1;
     */
    conversationId?: string;
    /**
     * @generated from field: uint32 seq = 2;
     */
    seq?: number;
    /**
     * @generated from field: string sender_id = 3;
     */
    senderId?: string;
    /**
     * @generated from field: string sender_name = 4;
     */
    senderName?: string;
    /**
     * @generated from field: string sender_role = 5;
     */
    senderRole?: string;
    /**
     * @generated from field: string text = 6;
     */
    text?: string;
    /**
     * @generated from field: string created_at = 7;
     */
    createdAt?: string;
    /**
     * @generated from field: optional string client_message_id = 8;
     */
    clientMessageId?: string;
    /**
     * @generated from field: optional string notice_code = 9;
     */
    noticeCode?: string;
    /**
     * @generated from field: repeated orcie.v1.UploadResponse attachments = 10;
     */
    attachments?: UploadResponseJson[];
    /**
     * @generated from field: optional uint32 parent_seq = 11;
     */
    parentSeq?: number;
    /**
     * @generated from field: optional uint32 reply_count = 12;
     */
    replyCount?: number;
    /**
     * @generated from field: optional string last_reply_at = 13;
     */
    lastReplyAt?: string;
    /**
     * Set when a member influenced the message (spec 04 section 5).
     *
     * @generated from field: optional bool tainted = 14;
     */
    tainted?: boolean;
    /**
     * Agent narration and tool calls, shown collapsed. Can hold secrets.
     *
     * @generated from field: repeated orcie.v1.WorkLogEntry work_log = 15;
     */
    workLog?: WorkLogEntryJson[];
};
/**
 * Describes the message orcie.v1.MessageOwnerView.
 * Use `create(MessageOwnerViewSchema)` to create a new message.
 */
export declare const MessageOwnerViewSchema: GenMessage<MessageOwnerView, {
    jsonType: MessageOwnerViewJson;
}>;
/**
 * @generated from message orcie.v1.WorkLogEntry
 */
export type WorkLogEntry = Message<"orcie.v1.WorkLogEntry"> & {
    /**
     * @generated from field: string kind = 1;
     */
    kind: string;
    /**
     * @generated from field: optional string tool = 2;
     */
    tool?: string | undefined;
    /**
     * @generated from field: string text = 3;
     */
    text: string;
};
/**
 * @generated from message orcie.v1.WorkLogEntry
 */
export type WorkLogEntryJson = {
    /**
     * @generated from field: string kind = 1;
     */
    kind?: string;
    /**
     * @generated from field: optional string tool = 2;
     */
    tool?: string;
    /**
     * @generated from field: string text = 3;
     */
    text?: string;
};
/**
 * Describes the message orcie.v1.WorkLogEntry.
 * Use `create(WorkLogEntrySchema)` to create a new message.
 */
export declare const WorkLogEntrySchema: GenMessage<WorkLogEntry, {
    jsonType: WorkLogEntryJson;
}>;
