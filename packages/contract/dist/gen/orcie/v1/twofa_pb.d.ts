import type { GenFile, GenMessage } from "@bufbuild/protobuf/codegenv2";
import type { Message } from "@bufbuild/protobuf";
/**
 * Describes the file orcie/v1/twofa.proto.
 */
export declare const file_orcie_v1_twofa: GenFile;
/**
 * GET /api/2fa: details for the 2FA screens.
 *
 * @generated from message orcie.v1.TwoFactorStatus
 */
export type TwoFactorStatus = Message<"orcie.v1.TwoFactorStatus"> & {
    /**
     * Unused recovery codes; 0 when not enrolled. Clients warn at 2 or fewer.
     *
     * @generated from field: uint32 recovery_codes_left = 1;
     */
    recoveryCodesLeft: number;
};
/**
 * GET /api/2fa: details for the 2FA screens.
 *
 * @generated from message orcie.v1.TwoFactorStatus
 */
export type TwoFactorStatusJson = {
    /**
     * Unused recovery codes; 0 when not enrolled. Clients warn at 2 or fewer.
     *
     * @generated from field: uint32 recovery_codes_left = 1;
     */
    recoveryCodesLeft?: number;
};
/**
 * Describes the message orcie.v1.TwoFactorStatus.
 * Use `create(TwoFactorStatusSchema)` to create a new message.
 */
export declare const TwoFactorStatusSchema: GenMessage<TwoFactorStatus, {
    jsonType: TwoFactorStatusJson;
}>;
/**
 * POST /api/2fa/enroll, body {}. Shown once. Calling it again before confirming replaces the
 * pending secret; after confirming it is refused with already_enrolled.
 *
 * @generated from message orcie.v1.TwoFactorEnrollBody
 */
export type TwoFactorEnrollBody = Message<"orcie.v1.TwoFactorEnrollBody"> & {
    /**
     * Base32 secret.
     *
     * @generated from field: string secret = 1;
     */
    secret: string;
    /**
     * For a QR code drawn in the browser.
     *
     * @generated from field: string otpauth_uri = 2;
     */
    otpauthUri: string;
};
/**
 * POST /api/2fa/enroll, body {}. Shown once. Calling it again before confirming replaces the
 * pending secret; after confirming it is refused with already_enrolled.
 *
 * @generated from message orcie.v1.TwoFactorEnrollBody
 */
export type TwoFactorEnrollBodyJson = {
    /**
     * Base32 secret.
     *
     * @generated from field: string secret = 1;
     */
    secret?: string;
    /**
     * For a QR code drawn in the browser.
     *
     * @generated from field: string otpauth_uri = 2;
     */
    otpauthUri?: string;
};
/**
 * Describes the message orcie.v1.TwoFactorEnrollBody.
 * Use `create(TwoFactorEnrollBodySchema)` to create a new message.
 */
export declare const TwoFactorEnrollBodySchema: GenMessage<TwoFactorEnrollBody, {
    jsonType: TwoFactorEnrollBodyJson;
}>;
/**
 * POST /api/2fa/confirm: the first code from the new authenticator.
 *
 * @generated from message orcie.v1.TwoFactorConfirmRequest
 */
export type TwoFactorConfirmRequest = Message<"orcie.v1.TwoFactorConfirmRequest"> & {
    /**
     * @generated from field: string code = 1;
     */
    code: string;
};
/**
 * POST /api/2fa/confirm: the first code from the new authenticator.
 *
 * @generated from message orcie.v1.TwoFactorConfirmRequest
 */
export type TwoFactorConfirmRequestJson = {
    /**
     * @generated from field: string code = 1;
     */
    code?: string;
};
/**
 * Describes the message orcie.v1.TwoFactorConfirmRequest.
 * Use `create(TwoFactorConfirmRequestSchema)` to create a new message.
 */
export declare const TwoFactorConfirmRequestSchema: GenMessage<TwoFactorConfirmRequest, {
    jsonType: TwoFactorConfirmRequestJson;
}>;
/**
 * Answer to a good confirm: 10 one-time recovery codes, shown once. The session is rotated (new
 * cookie and CSRF token: read the session again) and the owner's other sessions are signed out.
 *
 * @generated from message orcie.v1.TwoFactorConfirmBody
 */
export type TwoFactorConfirmBody = Message<"orcie.v1.TwoFactorConfirmBody"> & {
    /**
     * @generated from field: repeated string recovery_codes = 1;
     */
    recoveryCodes: string[];
};
/**
 * Answer to a good confirm: 10 one-time recovery codes, shown once. The session is rotated (new
 * cookie and CSRF token: read the session again) and the owner's other sessions are signed out.
 *
 * @generated from message orcie.v1.TwoFactorConfirmBody
 */
export type TwoFactorConfirmBodyJson = {
    /**
     * @generated from field: repeated string recovery_codes = 1;
     */
    recoveryCodes?: string[];
};
/**
 * Describes the message orcie.v1.TwoFactorConfirmBody.
 * Use `create(TwoFactorConfirmBodySchema)` to create a new message.
 */
export declare const TwoFactorConfirmBodySchema: GenMessage<TwoFactorConfirmBody, {
    jsonType: TwoFactorConfirmBodyJson;
}>;
/**
 * POST /api/2fa/verify: exactly one of the two (the server refuses a body with neither). A
 * recovery code is consumed when used. A good verify answers 204 and rotates the session; the
 * owner's other sessions that have not passed 2FA are signed out.
 *
 * @generated from message orcie.v1.TwoFactorVerifyRequest
 */
export type TwoFactorVerifyRequest = Message<"orcie.v1.TwoFactorVerifyRequest"> & {
    /**
     * @generated from oneof orcie.v1.TwoFactorVerifyRequest.method
     */
    method: {
        /**
         * @generated from field: string code = 1;
         */
        value: string;
        case: "code";
    } | {
        /**
         * @generated from field: string recovery_code = 2;
         */
        value: string;
        case: "recoveryCode";
    } | {
        case: undefined;
        value?: undefined;
    };
};
/**
 * POST /api/2fa/verify: exactly one of the two (the server refuses a body with neither). A
 * recovery code is consumed when used. A good verify answers 204 and rotates the session; the
 * owner's other sessions that have not passed 2FA are signed out.
 *
 * @generated from message orcie.v1.TwoFactorVerifyRequest
 */
export type TwoFactorVerifyRequestJson = {
    /**
     * @generated from field: string code = 1;
     */
    code?: string;
    /**
     * @generated from field: string recovery_code = 2;
     */
    recoveryCode?: string;
};
/**
 * Describes the message orcie.v1.TwoFactorVerifyRequest.
 * Use `create(TwoFactorVerifyRequestSchema)` to create a new message.
 */
export declare const TwoFactorVerifyRequestSchema: GenMessage<TwoFactorVerifyRequest, {
    jsonType: TwoFactorVerifyRequestJson;
}>;
/**
 * Refusals other than the lockout, which is TooManyAttempts (session.proto):
 * - bad_code (400): wrong or reused code, or a malformed body; counts toward the lockout.
 * - not_enrolled (409): verify or confirm before enroll.
 * - already_enrolled (409): enroll after confirming.
 * - 2fa_key_unavailable (503): the server key cannot decrypt the stored secret; run `orcie 2fa-reset`.
 * - 2fa_required (403): any other route while the second factor is required and not passed.
 *
 * @generated from message orcie.v1.TwoFactorRefusal
 */
export type TwoFactorRefusal = Message<"orcie.v1.TwoFactorRefusal"> & {
    /**
     * @generated from field: string error = 1;
     */
    error: string;
};
/**
 * Refusals other than the lockout, which is TooManyAttempts (session.proto):
 * - bad_code (400): wrong or reused code, or a malformed body; counts toward the lockout.
 * - not_enrolled (409): verify or confirm before enroll.
 * - already_enrolled (409): enroll after confirming.
 * - 2fa_key_unavailable (503): the server key cannot decrypt the stored secret; run `orcie 2fa-reset`.
 * - 2fa_required (403): any other route while the second factor is required and not passed.
 *
 * @generated from message orcie.v1.TwoFactorRefusal
 */
export type TwoFactorRefusalJson = {
    /**
     * @generated from field: string error = 1;
     */
    error?: string;
};
/**
 * Describes the message orcie.v1.TwoFactorRefusal.
 * Use `create(TwoFactorRefusalSchema)` to create a new message.
 */
export declare const TwoFactorRefusalSchema: GenMessage<TwoFactorRefusal, {
    jsonType: TwoFactorRefusalJson;
}>;
