import type { GenFile, GenMessage } from "@bufbuild/protobuf/codegenv2";
import type { Message } from "@bufbuild/protobuf";
/**
 * Describes the file orcie/v1/conversations.proto.
 */
export declare const file_orcie_v1_conversations: GenFile;
/**
 * A conversation as one viewer sees it (spec 01 sections 1, 6 and 8).
 *
 * @generated from message orcie.v1.ConversationView
 */
export type ConversationView = Message<"orcie.v1.ConversationView"> & {
    /**
     * @generated from field: string id = 1;
     */
    id: string;
    /**
     * Agent-pair chats are owner-only and never count toward the owner's unread total.
     *
     * @generated from field: string kind = 2;
     */
    kind: string;
    /**
     * @generated from field: string title = 3;
     */
    title: string;
    /**
     * Per viewer. Replies never count.
     *
     * @generated from field: uint32 unread = 4;
     */
    unread: number;
    /**
     * Number of the last top-level message, or 0 when empty.
     *
     * @generated from field: uint32 last_seq = 5;
     */
    lastSeq: number;
    /**
     * Absent when the conversation is empty.
     *
     * @generated from field: optional string last_message_at = 6;
     */
    lastMessageAt?: string | undefined;
};
/**
 * A conversation as one viewer sees it (spec 01 sections 1, 6 and 8).
 *
 * @generated from message orcie.v1.ConversationView
 */
export type ConversationViewJson = {
    /**
     * @generated from field: string id = 1;
     */
    id?: string;
    /**
     * Agent-pair chats are owner-only and never count toward the owner's unread total.
     *
     * @generated from field: string kind = 2;
     */
    kind?: string;
    /**
     * @generated from field: string title = 3;
     */
    title?: string;
    /**
     * Per viewer. Replies never count.
     *
     * @generated from field: uint32 unread = 4;
     */
    unread?: number;
    /**
     * Number of the last top-level message, or 0 when empty.
     *
     * @generated from field: uint32 last_seq = 5;
     */
    lastSeq?: number;
    /**
     * Absent when the conversation is empty.
     *
     * @generated from field: optional string last_message_at = 6;
     */
    lastMessageAt?: string;
};
/**
 * Describes the message orcie.v1.ConversationView.
 * Use `create(ConversationViewSchema)` to create a new message.
 */
export declare const ConversationViewSchema: GenMessage<ConversationView, {
    jsonType: ConversationViewJson;
}>;
/**
 * Thread header data carried by a top-level message and by live events for a reply.
 *
 * @generated from message orcie.v1.ThreadSummary
 */
export type ThreadSummary = Message<"orcie.v1.ThreadSummary"> & {
    /**
     * @generated from field: uint32 parent_seq = 1;
     */
    parentSeq: number;
    /**
     * @generated from field: uint32 reply_count = 2;
     */
    replyCount: number;
    /**
     * @generated from field: optional string last_reply_at = 3;
     */
    lastReplyAt?: string | undefined;
};
/**
 * Thread header data carried by a top-level message and by live events for a reply.
 *
 * @generated from message orcie.v1.ThreadSummary
 */
export type ThreadSummaryJson = {
    /**
     * @generated from field: uint32 parent_seq = 1;
     */
    parentSeq?: number;
    /**
     * @generated from field: uint32 reply_count = 2;
     */
    replyCount?: number;
    /**
     * @generated from field: optional string last_reply_at = 3;
     */
    lastReplyAt?: string;
};
/**
 * Describes the message orcie.v1.ThreadSummary.
 * Use `create(ThreadSummarySchema)` to create a new message.
 */
export declare const ThreadSummarySchema: GenMessage<ThreadSummary, {
    jsonType: ThreadSummaryJson;
}>;
/**
 * Body of POST /api/conversations/:id/messages. Closed: sender, role, taint and every other field
 * are rejected (400); the platform stamps those itself (spec 04 section 5).
 *
 * @generated from message orcie.v1.PostMessageBody
 */
export type PostMessageBody = Message<"orcie.v1.PostMessageBody"> & {
    /**
     * @generated from field: string text = 1;
     */
    text: string;
    /**
     * Client-generated; the server dedupes on (workspace, sender, conversation, client_message_id).
     *
     * @generated from field: string client_message_id = 2;
     */
    clientMessageId: string;
    /**
     * Top-level message number to reply to.
     *
     * @generated from field: optional uint32 parent_seq = 3;
     */
    parentSeq?: number | undefined;
};
/**
 * Body of POST /api/conversations/:id/messages. Closed: sender, role, taint and every other field
 * are rejected (400); the platform stamps those itself (spec 04 section 5).
 *
 * @generated from message orcie.v1.PostMessageBody
 */
export type PostMessageBodyJson = {
    /**
     * @generated from field: string text = 1;
     */
    text?: string;
    /**
     * Client-generated; the server dedupes on (workspace, sender, conversation, client_message_id).
     *
     * @generated from field: string client_message_id = 2;
     */
    clientMessageId?: string;
    /**
     * Top-level message number to reply to.
     *
     * @generated from field: optional uint32 parent_seq = 3;
     */
    parentSeq?: number;
};
/**
 * Describes the message orcie.v1.PostMessageBody.
 * Use `create(PostMessageBodySchema)` to create a new message.
 */
export declare const PostMessageBodySchema: GenMessage<PostMessageBody, {
    jsonType: PostMessageBodyJson;
}>;
