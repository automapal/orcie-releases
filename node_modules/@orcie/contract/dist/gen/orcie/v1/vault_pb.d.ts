import type { GenFile, GenMessage } from "@bufbuild/protobuf/codegenv2";
import type { Message } from "@bufbuild/protobuf";
/**
 * Describes the file orcie/v1/vault.proto.
 */
export declare const file_orcie_v1_vault: GenFile;
/**
 * One entry as the owner sees it. No secret, no secret length.
 *
 * @generated from message orcie.v1.VaultEntryView
 */
export type VaultEntryView = Message<"orcie.v1.VaultEntryView"> & {
    /**
     * @generated from field: string id = 1;
     */
    id: string;
    /**
     * What the owner calls it, for example "github". Unique, case-insensitive.
     *
     * @generated from field: string service = 2;
     */
    service: string;
    /**
     * @generated from field: string account = 3;
     */
    account: string;
    /**
     * The login address. After a vault_get, web and browser calls go only to this host for the rest of
     * the turn; with no URL, no web or browser call is allowed (D37).
     *
     * @generated from field: optional string url = 4;
     */
    url?: string | undefined;
    /**
     * Agents granted this entry, by id.
     *
     * @generated from field: repeated string granted_to = 5;
     */
    grantedTo: string[];
    /**
     * Shorter than 8 characters: kept for the owner's own use, never grantable (D37).
     *
     * @generated from field: bool short = 6;
     */
    short: boolean;
    /**
     * @generated from field: string created_at = 7;
     */
    createdAt: string;
    /**
     * @generated from field: string updated_at = 8;
     */
    updatedAt: string;
};
/**
 * One entry as the owner sees it. No secret, no secret length.
 *
 * @generated from message orcie.v1.VaultEntryView
 */
export type VaultEntryViewJson = {
    /**
     * @generated from field: string id = 1;
     */
    id?: string;
    /**
     * What the owner calls it, for example "github". Unique, case-insensitive.
     *
     * @generated from field: string service = 2;
     */
    service?: string;
    /**
     * @generated from field: string account = 3;
     */
    account?: string;
    /**
     * The login address. After a vault_get, web and browser calls go only to this host for the rest of
     * the turn; with no URL, no web or browser call is allowed (D37).
     *
     * @generated from field: optional string url = 4;
     */
    url?: string;
    /**
     * Agents granted this entry, by id.
     *
     * @generated from field: repeated string granted_to = 5;
     */
    grantedTo?: string[];
    /**
     * Shorter than 8 characters: kept for the owner's own use, never grantable (D37).
     *
     * @generated from field: bool short = 6;
     */
    short?: boolean;
    /**
     * @generated from field: string created_at = 7;
     */
    createdAt?: string;
    /**
     * @generated from field: string updated_at = 8;
     */
    updatedAt?: string;
};
/**
 * Describes the message orcie.v1.VaultEntryView.
 * Use `create(VaultEntryViewSchema)` to create a new message.
 */
export declare const VaultEntryViewSchema: GenMessage<VaultEntryView, {
    jsonType: VaultEntryViewJson;
}>;
/**
 * @generated from message orcie.v1.VaultList
 */
export type VaultList = Message<"orcie.v1.VaultList"> & {
    /**
     * @generated from field: repeated orcie.v1.VaultEntryView entries = 1;
     */
    entries: VaultEntryView[];
};
/**
 * @generated from message orcie.v1.VaultList
 */
export type VaultListJson = {
    /**
     * @generated from field: repeated orcie.v1.VaultEntryView entries = 1;
     */
    entries?: VaultEntryViewJson[];
};
/**
 * Describes the message orcie.v1.VaultList.
 * Use `create(VaultListSchema)` to create a new message.
 */
export declare const VaultListSchema: GenMessage<VaultList, {
    jsonType: VaultListJson;
}>;
/**
 * POST /api/vault. Closed body.
 *
 * @generated from message orcie.v1.VaultEntryCreate
 */
export type VaultEntryCreate = Message<"orcie.v1.VaultEntryCreate"> & {
    /**
     * @generated from field: string service = 1;
     */
    service: string;
    /**
     * @generated from field: string account = 2;
     */
    account: string;
    /**
     * @generated from field: string secret = 3;
     */
    secret: string;
    /**
     * @generated from field: optional string url = 4;
     */
    url?: string | undefined;
};
/**
 * POST /api/vault. Closed body.
 *
 * @generated from message orcie.v1.VaultEntryCreate
 */
export type VaultEntryCreateJson = {
    /**
     * @generated from field: string service = 1;
     */
    service?: string;
    /**
     * @generated from field: string account = 2;
     */
    account?: string;
    /**
     * @generated from field: string secret = 3;
     */
    secret?: string;
    /**
     * @generated from field: optional string url = 4;
     */
    url?: string;
};
/**
 * Describes the message orcie.v1.VaultEntryCreate.
 * Use `create(VaultEntryCreateSchema)` to create a new message.
 */
export declare const VaultEntryCreateSchema: GenMessage<VaultEntryCreate, {
    jsonType: VaultEntryCreateJson;
}>;
/**
 * PATCH /api/vault/:id. Any of the fields; a field left out is unchanged. Making a granted secret
 * shorter than 8 characters is refused with secret_too_short: remove the grants first.
 *
 * @generated from message orcie.v1.VaultEntryUpdate
 */
export type VaultEntryUpdate = Message<"orcie.v1.VaultEntryUpdate"> & {
    /**
     * @generated from field: optional string account = 1;
     */
    account?: string | undefined;
    /**
     * @generated from field: optional string secret = 2;
     */
    secret?: string | undefined;
    /**
     * @generated from field: optional string url = 3;
     */
    url?: string | undefined;
};
/**
 * PATCH /api/vault/:id. Any of the fields; a field left out is unchanged. Making a granted secret
 * shorter than 8 characters is refused with secret_too_short: remove the grants first.
 *
 * @generated from message orcie.v1.VaultEntryUpdate
 */
export type VaultEntryUpdateJson = {
    /**
     * @generated from field: optional string account = 1;
     */
    account?: string;
    /**
     * @generated from field: optional string secret = 2;
     */
    secret?: string;
    /**
     * @generated from field: optional string url = 3;
     */
    url?: string;
};
/**
 * Describes the message orcie.v1.VaultEntryUpdate.
 * Use `create(VaultEntryUpdateSchema)` to create a new message.
 */
export declare const VaultEntryUpdateSchema: GenMessage<VaultEntryUpdate, {
    jsonType: VaultEntryUpdateJson;
}>;
/**
 * PUT /api/vault/:id/grants: the full list of agents that may get this entry. Granting a short secret
 * is refused with secret_too_short.
 *
 * @generated from message orcie.v1.VaultGrants
 */
export type VaultGrants = Message<"orcie.v1.VaultGrants"> & {
    /**
     * @generated from field: repeated string agent_ids = 1;
     */
    agentIds: string[];
};
/**
 * PUT /api/vault/:id/grants: the full list of agents that may get this entry. Granting a short secret
 * is refused with secret_too_short.
 *
 * @generated from message orcie.v1.VaultGrants
 */
export type VaultGrantsJson = {
    /**
     * @generated from field: repeated string agent_ids = 1;
     */
    agentIds?: string[];
};
/**
 * Describes the message orcie.v1.VaultGrants.
 * Use `create(VaultGrantsSchema)` to create a new message.
 */
export declare const VaultGrantsSchema: GenMessage<VaultGrants, {
    jsonType: VaultGrantsJson;
}>;
/**
 * Refusals on the vault routes, as {error}.
 * - secret_too_short (409): granting a secret under 8 characters, or shortening a granted one.
 * - duplicate_service (409): another entry has this service name.
 * - not_found (404), bad_request (400).
 *
 * @generated from message orcie.v1.VaultRefusal
 */
export type VaultRefusal = Message<"orcie.v1.VaultRefusal"> & {
    /**
     * @generated from field: string error = 1;
     */
    error: string;
};
/**
 * Refusals on the vault routes, as {error}.
 * - secret_too_short (409): granting a secret under 8 characters, or shortening a granted one.
 * - duplicate_service (409): another entry has this service name.
 * - not_found (404), bad_request (400).
 *
 * @generated from message orcie.v1.VaultRefusal
 */
export type VaultRefusalJson = {
    /**
     * @generated from field: string error = 1;
     */
    error?: string;
};
/**
 * Describes the message orcie.v1.VaultRefusal.
 * Use `create(VaultRefusalSchema)` to create a new message.
 */
export declare const VaultRefusalSchema: GenMessage<VaultRefusal, {
    jsonType: VaultRefusalJson;
}>;
/**
 * The decision for one tool call (D37 rule 1), asked by the agent's PreToolUse hook and by the fake
 * provider before every tool call. Internal to the platform; never sent to a browser.
 *
 * @generated from message orcie.v1.ToolDecision
 */
export type ToolDecision = Message<"orcie.v1.ToolDecision"> & {
    /**
     * @generated from field: bool allow = 1;
     */
    allow: boolean;
    /**
     * Why a call was refused, for the agent; never holds a secret.
     *
     * @generated from field: optional string reason = 2;
     */
    reason?: string | undefined;
};
/**
 * The decision for one tool call (D37 rule 1), asked by the agent's PreToolUse hook and by the fake
 * provider before every tool call. Internal to the platform; never sent to a browser.
 *
 * @generated from message orcie.v1.ToolDecision
 */
export type ToolDecisionJson = {
    /**
     * @generated from field: bool allow = 1;
     */
    allow?: boolean;
    /**
     * Why a call was refused, for the agent; never holds a secret.
     *
     * @generated from field: optional string reason = 2;
     */
    reason?: string;
};
/**
 * Describes the message orcie.v1.ToolDecision.
 * Use `create(ToolDecisionSchema)` to create a new message.
 */
export declare const ToolDecisionSchema: GenMessage<ToolDecision, {
    jsonType: ToolDecisionJson;
}>;
