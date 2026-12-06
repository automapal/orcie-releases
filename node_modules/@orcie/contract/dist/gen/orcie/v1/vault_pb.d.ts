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
    /**
     * "login" (a password for a sign-in page, reached with vault_get) or "code_host" (D66: a code-host
     * token for git over https, never given to the model; see "Code-host credential" below).
     *
     * @generated from field: string kind = 9;
     */
    kind: string;
    /**
     * code_host only: the host git reaches, lower case, for example "github.com".
     *
     * @generated from field: optional string host = 10;
     */
    host?: string | undefined;
    /**
     * code_host only: the owner's label for what the token may do. The token's real reach is the code
     * host's own (a fine-grained token limited to the repositories and permission the owner picked).
     *
     * @generated from field: optional string access = 11;
     */
    access?: string | undefined;
    /**
     * code_host only: agents whose name starts with one of these (case-insensitive) get it too.
     *
     * @generated from field: repeated string grant_prefixes = 12;
     */
    grantPrefixes: string[];
    /**
     * code_host only: agents whose name starts with one of these never get it, whatever the grants say.
     *
     * @generated from field: repeated string exclude_prefixes = 13;
     */
    excludePrefixes: string[];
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
    /**
     * "login" (a password for a sign-in page, reached with vault_get) or "code_host" (D66: a code-host
     * token for git over https, never given to the model; see "Code-host credential" below).
     *
     * @generated from field: string kind = 9;
     */
    kind?: string;
    /**
     * code_host only: the host git reaches, lower case, for example "github.com".
     *
     * @generated from field: optional string host = 10;
     */
    host?: string;
    /**
     * code_host only: the owner's label for what the token may do. The token's real reach is the code
     * host's own (a fine-grained token limited to the repositories and permission the owner picked).
     *
     * @generated from field: optional string access = 11;
     */
    access?: string;
    /**
     * code_host only: agents whose name starts with one of these (case-insensitive) get it too.
     *
     * @generated from field: repeated string grant_prefixes = 12;
     */
    grantPrefixes?: string[];
    /**
     * code_host only: agents whose name starts with one of these never get it, whatever the grants say.
     *
     * @generated from field: repeated string exclude_prefixes = 13;
     */
    excludePrefixes?: string[];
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
 * POST /api/vault. Closed body. D69: the sign-in site is required (an https URL); without one, site_required.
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
     * Required for a login entry (site_required, D69); a code_host entry has none.
     *
     * @generated from field: optional string url = 4;
     */
    url?: string | undefined;
    /**
     * "login" when left out. "code_host" needs host and no url; its account (the user name git sends) may
     * be left out and is then "x-access-token".
     *
     * @generated from field: optional string kind = 5;
     */
    kind?: string | undefined;
    /**
     * @generated from field: optional string host = 6;
     */
    host?: string | undefined;
    /**
     * @generated from field: optional string access = 7;
     */
    access?: string | undefined;
};
/**
 * POST /api/vault. Closed body. D69: the sign-in site is required (an https URL); without one, site_required.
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
     * Required for a login entry (site_required, D69); a code_host entry has none.
     *
     * @generated from field: optional string url = 4;
     */
    url?: string;
    /**
     * "login" when left out. "code_host" needs host and no url; its account (the user name git sends) may
     * be left out and is then "x-access-token".
     *
     * @generated from field: optional string kind = 5;
     */
    kind?: string;
    /**
     * @generated from field: optional string host = 6;
     */
    host?: string;
    /**
     * @generated from field: optional string access = 7;
     */
    access?: string;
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
 * shorter than 8 characters is refused with secret_too_short: remove the grants first. D69: the site can be
 * changed but not cleared ("" is refused with site_required).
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
    /**
     * code_host only.
     *
     * @generated from field: optional string access = 4;
     */
    access?: string | undefined;
};
/**
 * PATCH /api/vault/:id. Any of the fields; a field left out is unchanged. Making a granted secret
 * shorter than 8 characters is refused with secret_too_short: remove the grants first. D69: the site can be
 * changed but not cleared ("" is refused with site_required).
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
    /**
     * code_host only.
     *
     * @generated from field: optional string access = 4;
     */
    access?: string;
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
 * is refused with secret_too_short. The prefixes are for code_host entries only (bad_request on a
 * login entry); left out, they are cleared.
 *
 * @generated from message orcie.v1.VaultGrants
 */
export type VaultGrants = Message<"orcie.v1.VaultGrants"> & {
    /**
     * @generated from field: repeated string agent_ids = 1;
     */
    agentIds: string[];
    /**
     * @generated from field: repeated string grant_prefixes = 2;
     */
    grantPrefixes: string[];
    /**
     * @generated from field: repeated string exclude_prefixes = 3;
     */
    excludePrefixes: string[];
};
/**
 * PUT /api/vault/:id/grants: the full list of agents that may get this entry. Granting a short secret
 * is refused with secret_too_short. The prefixes are for code_host entries only (bad_request on a
 * login entry); left out, they are cleared.
 *
 * @generated from message orcie.v1.VaultGrants
 */
export type VaultGrantsJson = {
    /**
     * @generated from field: repeated string agent_ids = 1;
     */
    agentIds?: string[];
    /**
     * @generated from field: repeated string grant_prefixes = 2;
     */
    grantPrefixes?: string[];
    /**
     * @generated from field: repeated string exclude_prefixes = 3;
     */
    excludePrefixes?: string[];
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
 * - secret_too_short (400): granting a secret under 8 characters, or shortening a granted one.
 * - duplicate_service (409): another entry has this service name.
 * - site_required (400, D69): a new entry without a sign-in site, or a change that clears it.
 * - not_found (404), bad_request (400).
 * - not_a_token (400): a code_host entry for github.com whose secret is not a GitHub token (github_pat_ or
 *   ghp_). git over https needs a token there, never the account password (D66).
 * - vault_unavailable (503): the vault cannot be opened (the server key was replaced, or the vault id or key
 *   fingerprint is missing under existing entries). Every vault route answers this, never an empty list; the
 *   rest of the server keeps running.
 *
 * @generated from message orcie.v1.VaultRefusal
 */
export type VaultRefusal = Message<"orcie.v1.VaultRefusal"> & {
    /**
     * @generated from field: string error = 1;
     */
    error: string;
    /**
     * Only with vault_unavailable: why, in words the owner can act on ("restore the server key"). Never a key,
     * a secret or a path.
     *
     * @generated from field: optional string message = 2;
     */
    message?: string | undefined;
};
/**
 * Refusals on the vault routes, as {error}.
 * - secret_too_short (400): granting a secret under 8 characters, or shortening a granted one.
 * - duplicate_service (409): another entry has this service name.
 * - site_required (400, D69): a new entry without a sign-in site, or a change that clears it.
 * - not_found (404), bad_request (400).
 * - not_a_token (400): a code_host entry for github.com whose secret is not a GitHub token (github_pat_ or
 *   ghp_). git over https needs a token there, never the account password (D66).
 * - vault_unavailable (503): the vault cannot be opened (the server key was replaced, or the vault id or key
 *   fingerprint is missing under existing entries). Every vault route answers this, never an empty list; the
 *   rest of the server keeps running.
 *
 * @generated from message orcie.v1.VaultRefusal
 */
export type VaultRefusalJson = {
    /**
     * @generated from field: string error = 1;
     */
    error?: string;
    /**
     * Only with vault_unavailable: why, in words the owner can act on ("restore the server key"). Never a key,
     * a secret or a path.
     *
     * @generated from field: optional string message = 2;
     */
    message?: string;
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
/**
 * Agent tool vault_list {}: the entries granted to the calling agent, never a secret. Refused in a
 * tainted turn (D30), like every gated tool.
 *
 * @generated from message orcie.v1.VaultToolEntry
 */
export type VaultToolEntry = Message<"orcie.v1.VaultToolEntry"> & {
    /**
     * @generated from field: string service = 1;
     */
    service: string;
    /**
     * @generated from field: string account = 2;
     */
    account: string;
    /**
     * @generated from field: optional string url = 3;
     */
    url?: string | undefined;
};
/**
 * Agent tool vault_list {}: the entries granted to the calling agent, never a secret. Refused in a
 * tainted turn (D30), like every gated tool.
 *
 * @generated from message orcie.v1.VaultToolEntry
 */
export type VaultToolEntryJson = {
    /**
     * @generated from field: string service = 1;
     */
    service?: string;
    /**
     * @generated from field: string account = 2;
     */
    account?: string;
    /**
     * @generated from field: optional string url = 3;
     */
    url?: string;
};
/**
 * Describes the message orcie.v1.VaultToolEntry.
 * Use `create(VaultToolEntrySchema)` to create a new message.
 */
export declare const VaultToolEntrySchema: GenMessage<VaultToolEntry, {
    jsonType: VaultToolEntryJson;
}>;
/**
 * @generated from message orcie.v1.VaultToolList
 */
export type VaultToolList = Message<"orcie.v1.VaultToolList"> & {
    /**
     * @generated from field: repeated orcie.v1.VaultToolEntry entries = 1;
     */
    entries: VaultToolEntry[];
};
/**
 * @generated from message orcie.v1.VaultToolList
 */
export type VaultToolListJson = {
    /**
     * @generated from field: repeated orcie.v1.VaultToolEntry entries = 1;
     */
    entries?: VaultToolEntryJson[];
};
/**
 * Describes the message orcie.v1.VaultToolList.
 * Use `create(VaultToolListSchema)` to create a new message.
 */
export declare const VaultToolListSchema: GenMessage<VaultToolList, {
    jsonType: VaultToolListJson;
}>;
/**
 * Agent tool vault_get {service}: the one entry, with its secret, if it is granted to the calling agent
 * (matched case-insensitively on service). Refused in a tainted turn, for an entry not granted, and for a
 * short secret. A refusal never says whether the service exists. Every get, allowed or refused, is
 * audited as vault.get without the value. From this call on, for the rest of the turn: web and browser
 * calls may reach only the url's host (none without a url); Bash, file writes and remember are refused
 * (vault.egress_refused); the provider session is never resumed; the secret is redacted from all output.
 * A call counts as finished only at its tool_result in the stream or when the CLI exits after the
 * sweep; a PostToolUse report is only a hint.
 *
 * @generated from message orcie.v1.VaultToolGet
 */
export type VaultToolGet = Message<"orcie.v1.VaultToolGet"> & {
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
 * Agent tool vault_get {service}: the one entry, with its secret, if it is granted to the calling agent
 * (matched case-insensitively on service). Refused in a tainted turn, for an entry not granted, and for a
 * short secret. A refusal never says whether the service exists. Every get, allowed or refused, is
 * audited as vault.get without the value. From this call on, for the rest of the turn: web and browser
 * calls may reach only the url's host (none without a url); Bash, file writes and remember are refused
 * (vault.egress_refused); the provider session is never resumed; the secret is redacted from all output.
 * A call counts as finished only at its tool_result in the stream or when the CLI exits after the
 * sweep; a PostToolUse report is only a hint.
 *
 * @generated from message orcie.v1.VaultToolGet
 */
export type VaultToolGetJson = {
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
 * Describes the message orcie.v1.VaultToolGet.
 * Use `create(VaultToolGetSchema)` to create a new message.
 */
export declare const VaultToolGetSchema: GenMessage<VaultToolGet, {
    jsonType: VaultToolGetJson;
}>;
