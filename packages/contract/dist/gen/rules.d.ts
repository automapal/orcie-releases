export type ConversationViewKind = "owner-dm" | "room" | "agent-pair";
export type MessageMemberViewSenderRole = "owner" | "member" | "agent" | "system";
export type MessageMemberViewNoticeCode = "paused-fan-out" | "agent-failed" | "agent-unavailable";
export type MessageOwnerViewSenderRole = "owner" | "member" | "agent" | "system";
export type MessageOwnerViewNoticeCode = "paused-fan-out" | "agent-failed" | "agent-unavailable" | "approval-expired" | "budget-stop";
export type WorkLogEntryKind = "narration" | "tool";
export type MemberStreamEventType = "message" | "conversation" | "agent" | "typing" | "session-revoked" | "resync";
export type MemberStreamEventStatus = "idle" | "working" | "browsing" | "stopped" | "unhealthy";
export type OwnerStreamEventType = "message" | "conversation" | "agent" | "typing" | "session-revoked" | "resync";
export type OwnerStreamEventStatus = "idle" | "working" | "browsing" | "stopped" | "unhealthy";
export type PersonViewState = "pending" | "approved" | "disabled";
export type PersonViewRole = "owner" | "member" | "viewer";
export type PersonPatchState = "approved" | "disabled";
export type SigninOutcomeSignin = "failed" | "rate_limited" | "disabled";
export type PeopleRefusalError = "pending" | "not_found" | "owner_record" | "bad_request";
export type SessionBodyRole = "owner" | "member" | "viewer";
export type SessionBodyPersonState = "pending" | "approved" | "disabled";
export type TooManyAttemptsError = "too_many_attempts";
export type TwoFactorRefusalError = "bad_code" | "not_enrolled" | "already_enrolled" | "2fa_key_unavailable" | "2fa_required";
export type VaultEntryViewKind = "login" | "code_host";
export type VaultEntryViewAccess = "read" | "write";
export type VaultEntryCreateKind = "login" | "code_host";
export type VaultEntryCreateAccess = "read" | "write";
export type VaultEntryUpdateAccess = "read" | "write";
export type VaultRefusalError = "secret_too_short" | "duplicate_service" | "site_required" | "not_found" | "bad_request" | "vault_unavailable" | "not_a_token";
export declare const RULES: {
    readonly "orcie.v1.ConversationView": {
        readonly id: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{1,64}$";
            readonly required: true;
        };
        readonly kind: {
            readonly kind: "string";
            readonly allowed: readonly ["owner-dm", "room", "agent-pair"];
            readonly required: true;
        };
        readonly title: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly unread: {
            readonly kind: "integer";
            readonly required: true;
        };
        readonly lastSeq: {
            readonly kind: "integer";
            readonly required: true;
        };
        readonly lastMessageAt: {
            readonly kind: "string";
        };
    };
    readonly "orcie.v1.ThreadSummary": {
        readonly parentSeq: {
            readonly kind: "integer";
            readonly min: 1;
            readonly required: true;
        };
        readonly replyCount: {
            readonly kind: "integer";
            readonly required: true;
        };
        readonly lastReplyAt: {
            readonly kind: "string";
        };
    };
    readonly "orcie.v1.PostMessageBody": {
        readonly text: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly clientMessageId: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{1,64}$";
            readonly required: true;
        };
        readonly parentSeq: {
            readonly kind: "integer";
            readonly min: 1;
        };
    };
    readonly "orcie.v1.UploadResponse": {
        readonly url: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly contentType: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly name: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly size: {
            readonly kind: "integer";
            readonly required: true;
        };
    };
    readonly "orcie.v1.MessageMemberView": {
        readonly conversationId: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{1,64}$";
            readonly required: true;
        };
        readonly seq: {
            readonly kind: "integer";
            readonly min: 1;
            readonly required: true;
        };
        readonly senderId: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly senderName: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly senderRole: {
            readonly kind: "string";
            readonly allowed: readonly ["owner", "member", "agent", "system"];
            readonly required: true;
        };
        readonly text: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly createdAt: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly clientMessageId: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{1,64}$";
        };
        readonly noticeCode: {
            readonly kind: "string";
            readonly allowed: readonly ["paused-fan-out", "agent-failed", "agent-unavailable"];
        };
        readonly attachments: {
            readonly kind: "message";
            readonly message: "orcie.v1.UploadResponse";
            readonly repeated: true;
        };
        readonly parentSeq: {
            readonly kind: "integer";
            readonly min: 1;
        };
        readonly replyCount: {
            readonly kind: "integer";
        };
        readonly lastReplyAt: {
            readonly kind: "string";
        };
    };
    readonly "orcie.v1.MessageOwnerView": {
        readonly conversationId: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{1,64}$";
            readonly required: true;
        };
        readonly seq: {
            readonly kind: "integer";
            readonly min: 1;
            readonly required: true;
        };
        readonly senderId: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly senderName: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly senderRole: {
            readonly kind: "string";
            readonly allowed: readonly ["owner", "member", "agent", "system"];
            readonly required: true;
        };
        readonly text: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly createdAt: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly clientMessageId: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{1,64}$";
        };
        readonly noticeCode: {
            readonly kind: "string";
            readonly allowed: readonly ["paused-fan-out", "agent-failed", "agent-unavailable", "approval-expired", "budget-stop"];
        };
        readonly attachments: {
            readonly kind: "message";
            readonly message: "orcie.v1.UploadResponse";
            readonly repeated: true;
        };
        readonly parentSeq: {
            readonly kind: "integer";
            readonly min: 1;
        };
        readonly replyCount: {
            readonly kind: "integer";
        };
        readonly lastReplyAt: {
            readonly kind: "string";
        };
        readonly tainted: {
            readonly kind: "bool";
        };
        readonly workLog: {
            readonly kind: "message";
            readonly message: "orcie.v1.WorkLogEntry";
            readonly repeated: true;
        };
    };
    readonly "orcie.v1.WorkLogEntry": {
        readonly kind: {
            readonly kind: "string";
            readonly allowed: readonly ["narration", "tool"];
            readonly required: true;
        };
        readonly tool: {
            readonly kind: "string";
        };
        readonly text: {
            readonly kind: "string";
            readonly required: true;
        };
    };
    readonly "orcie.v1.MemberStreamEvent": {
        readonly id: {
            readonly kind: "integer";
            readonly min: 1;
            readonly required: true;
        };
        readonly type: {
            readonly kind: "string";
            readonly allowed: readonly ["message", "conversation", "agent", "typing", "session-revoked", "resync"];
            readonly required: true;
        };
        readonly message: {
            readonly kind: "message";
            readonly message: "orcie.v1.MessageMemberView";
        };
        readonly thread: {
            readonly kind: "message";
            readonly message: "orcie.v1.ThreadSummary";
        };
        readonly conversationId: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{1,64}$";
        };
        readonly unread: {
            readonly kind: "integer";
        };
        readonly agentId: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{1,64}$";
        };
        readonly status: {
            readonly kind: "string";
            readonly allowed: readonly ["idle", "working", "browsing", "stopped", "unhealthy"];
        };
        readonly on: {
            readonly kind: "bool";
        };
    };
    readonly "orcie.v1.OwnerStreamEvent": {
        readonly id: {
            readonly kind: "integer";
            readonly min: 1;
            readonly required: true;
        };
        readonly type: {
            readonly kind: "string";
            readonly allowed: readonly ["message", "conversation", "agent", "typing", "session-revoked", "resync"];
            readonly required: true;
        };
        readonly message: {
            readonly kind: "message";
            readonly message: "orcie.v1.MessageOwnerView";
        };
        readonly thread: {
            readonly kind: "message";
            readonly message: "orcie.v1.ThreadSummary";
        };
        readonly conversationId: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{1,64}$";
        };
        readonly unread: {
            readonly kind: "integer";
        };
        readonly agentId: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{1,64}$";
        };
        readonly status: {
            readonly kind: "string";
            readonly allowed: readonly ["idle", "working", "browsing", "stopped", "unhealthy"];
        };
        readonly on: {
            readonly kind: "bool";
        };
    };
    readonly "orcie.v1.PersonView": {
        readonly id: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{1,64}$";
            readonly required: true;
        };
        readonly displayName: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly email: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly state: {
            readonly kind: "string";
            readonly allowed: readonly ["pending", "approved", "disabled"];
            readonly required: true;
        };
        readonly role: {
            readonly kind: "string";
            readonly allowed: readonly ["owner", "member", "viewer"];
            readonly required: true;
        };
        readonly createdAt: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly lastSeenAt: {
            readonly kind: "string";
        };
        readonly googleLinked: {
            readonly kind: "bool";
            readonly required: true;
        };
    };
    readonly "orcie.v1.PeopleList": {
        readonly people: {
            readonly kind: "message";
            readonly message: "orcie.v1.PersonView";
            readonly repeated: true;
        };
    };
    readonly "orcie.v1.PersonPatch": {
        readonly state: {
            readonly kind: "string";
            readonly allowed: readonly ["approved", "disabled"];
            readonly required: true;
        };
    };
    readonly "orcie.v1.SessionView": {
        readonly id: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{16,64}$";
            readonly required: true;
        };
        readonly personId: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{1,64}$";
            readonly required: true;
        };
        readonly createdAt: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly lastUsedAt: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly current: {
            readonly kind: "bool";
            readonly required: true;
        };
        readonly secondFactorPassed: {
            readonly kind: "bool";
            readonly required: true;
        };
    };
    readonly "orcie.v1.SessionList": {
        readonly sessions: {
            readonly kind: "message";
            readonly message: "orcie.v1.SessionView";
            readonly repeated: true;
        };
    };
    readonly "orcie.v1.AuthMethods": {
        readonly google: {
            readonly kind: "bool";
            readonly required: true;
        };
    };
    readonly "orcie.v1.GoogleSettings": {
        readonly configured: {
            readonly kind: "bool";
            readonly required: true;
        };
        readonly clientId: {
            readonly kind: "string";
        };
        readonly redirectUri: {
            readonly kind: "string";
            readonly required: true;
        };
    };
    readonly "orcie.v1.GoogleSettingsUpdate": {
        readonly clientId: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9._-]{8,200}$";
            readonly required: true;
        };
        readonly clientSecret: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9._~-]{8,200}$";
            readonly required: true;
        };
    };
    readonly "orcie.v1.SigninOutcome": {
        readonly signin: {
            readonly kind: "string";
            readonly allowed: readonly ["failed", "rate_limited", "disabled"];
            readonly required: true;
        };
    };
    readonly "orcie.v1.PeopleRefusal": {
        readonly error: {
            readonly kind: "string";
            readonly allowed: readonly ["pending", "not_found", "owner_record", "bad_request"];
            readonly required: true;
        };
    };
    readonly "orcie.v1.SessionBody": {
        readonly personId: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9_-]{1,64}$";
            readonly required: true;
        };
        readonly displayName: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly role: {
            readonly kind: "string";
            readonly allowed: readonly ["owner", "member", "viewer"];
            readonly required: true;
        };
        readonly secondFactorPassed: {
            readonly kind: "bool";
            readonly required: true;
        };
        readonly csrfToken: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly secondFactorRequired: {
            readonly kind: "bool";
            readonly required: true;
        };
        readonly secondFactorEnrolled: {
            readonly kind: "bool";
            readonly required: true;
        };
        readonly personState: {
            readonly kind: "string";
            readonly allowed: readonly ["pending", "approved", "disabled"];
            readonly required: true;
        };
        readonly features: {
            readonly kind: "message";
            readonly message: "orcie.v1.SessionFeatures";
        };
        readonly publicAddress: {
            readonly kind: "bool";
        };
    };
    readonly "orcie.v1.SessionFeatures": {
        readonly requests: {
            readonly kind: "bool";
        };
        readonly files: {
            readonly kind: "bool";
        };
        readonly browser: {
            readonly kind: "bool";
        };
        readonly vault: {
            readonly kind: "bool";
        };
        readonly vm: {
            readonly kind: "bool";
        };
        readonly invites: {
            readonly kind: "bool";
        };
    };
    readonly "orcie.v1.TooManyAttempts": {
        readonly error: {
            readonly kind: "string";
            readonly allowed: readonly ["too_many_attempts"];
            readonly required: true;
        };
        readonly retryAfter: {
            readonly kind: "integer";
            readonly min: 900;
            readonly required: true;
        };
    };
    readonly "orcie.v1.StatusBody": {
        readonly version: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly build: {
            readonly kind: "string";
            readonly required: true;
        };
    };
    readonly "orcie.v1.TwoFactorStatus": {
        readonly recoveryCodesLeft: {
            readonly kind: "integer";
            readonly required: true;
        };
    };
    readonly "orcie.v1.TwoFactorEnrollBody": {
        readonly secret: {
            readonly kind: "string";
            readonly pattern: "^[A-Z2-7]{16,64}$";
            readonly required: true;
        };
        readonly otpauthUri: {
            readonly kind: "string";
            readonly pattern: "^otpauth://totp/.+$";
            readonly required: true;
        };
    };
    readonly "orcie.v1.TwoFactorConfirmRequest": {
        readonly code: {
            readonly kind: "string";
            readonly pattern: "^[0-9]{6}$";
            readonly required: true;
        };
    };
    readonly "orcie.v1.TwoFactorConfirmBody": {
        readonly recoveryCodes: {
            readonly kind: "string";
            readonly repeated: true;
        };
    };
    readonly "orcie.v1.TwoFactorVerifyRequest": {
        readonly code: {
            readonly kind: "string";
            readonly pattern: "^[0-9]{6}$";
        };
        readonly recoveryCode: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9-]{8,32}$";
        };
    };
    readonly "orcie.v1.TwoFactorRefusal": {
        readonly error: {
            readonly kind: "string";
            readonly allowed: readonly ["bad_code", "not_enrolled", "already_enrolled", "2fa_key_unavailable", "2fa_required"];
            readonly required: true;
        };
    };
    readonly "orcie.v1.VaultEntryView": {
        readonly id: {
            readonly kind: "string";
            readonly pattern: "^v_[A-Za-z0-9_-]{8,32}$";
            readonly required: true;
        };
        readonly service: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9][A-Za-z0-9 ._@+-]{0,63}$";
            readonly required: true;
        };
        readonly account: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly url: {
            readonly kind: "string";
        };
        readonly grantedTo: {
            readonly kind: "string";
            readonly repeated: true;
        };
        readonly short: {
            readonly kind: "bool";
            readonly required: true;
        };
        readonly createdAt: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly updatedAt: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly kind: {
            readonly kind: "string";
            readonly allowed: readonly ["login", "code_host"];
            readonly required: true;
        };
        readonly host: {
            readonly kind: "string";
        };
        readonly access: {
            readonly kind: "string";
            readonly allowed: readonly ["read", "write"];
        };
        readonly grantPrefixes: {
            readonly kind: "string";
            readonly repeated: true;
        };
        readonly excludePrefixes: {
            readonly kind: "string";
            readonly repeated: true;
        };
    };
    readonly "orcie.v1.VaultList": {
        readonly entries: {
            readonly kind: "message";
            readonly message: "orcie.v1.VaultEntryView";
            readonly repeated: true;
        };
    };
    readonly "orcie.v1.VaultEntryCreate": {
        readonly service: {
            readonly kind: "string";
            readonly pattern: "^[A-Za-z0-9][A-Za-z0-9 ._@+-]{0,63}$";
            readonly required: true;
        };
        readonly account: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly secret: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly url: {
            readonly kind: "string";
            readonly pattern: "^https://[^\\s/]{1,253}(/.*)?$";
        };
        readonly kind: {
            readonly kind: "string";
            readonly allowed: readonly ["login", "code_host"];
        };
        readonly host: {
            readonly kind: "string";
            readonly pattern: "^[a-z0-9]([a-z0-9-]{0,62}[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]{0,62}[a-z0-9])?)+$";
        };
        readonly access: {
            readonly kind: "string";
            readonly allowed: readonly ["read", "write"];
        };
    };
    readonly "orcie.v1.VaultEntryUpdate": {
        readonly account: {
            readonly kind: "string";
        };
        readonly secret: {
            readonly kind: "string";
        };
        readonly url: {
            readonly kind: "string";
            readonly pattern: "^https://[^\\s/]{1,253}(/.*)?$";
        };
        readonly access: {
            readonly kind: "string";
            readonly allowed: readonly ["read", "write"];
        };
    };
    readonly "orcie.v1.VaultGrants": {
        readonly agentIds: {
            readonly kind: "string";
            readonly repeated: true;
        };
        readonly grantPrefixes: {
            readonly kind: "string";
            readonly repeated: true;
        };
        readonly excludePrefixes: {
            readonly kind: "string";
            readonly repeated: true;
        };
    };
    readonly "orcie.v1.VaultRefusal": {
        readonly error: {
            readonly kind: "string";
            readonly allowed: readonly ["secret_too_short", "duplicate_service", "site_required", "not_found", "bad_request", "vault_unavailable", "not_a_token"];
            readonly required: true;
        };
        readonly message: {
            readonly kind: "string";
        };
    };
    readonly "orcie.v1.ToolDecision": {
        readonly allow: {
            readonly kind: "bool";
            readonly required: true;
        };
        readonly reason: {
            readonly kind: "string";
        };
    };
    readonly "orcie.v1.VaultToolEntry": {
        readonly service: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly account: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly url: {
            readonly kind: "string";
        };
    };
    readonly "orcie.v1.VaultToolList": {
        readonly entries: {
            readonly kind: "message";
            readonly message: "orcie.v1.VaultToolEntry";
            readonly repeated: true;
        };
    };
    readonly "orcie.v1.VaultToolGet": {
        readonly service: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly account: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly secret: {
            readonly kind: "string";
            readonly required: true;
        };
        readonly url: {
            readonly kind: "string";
        };
    };
};
