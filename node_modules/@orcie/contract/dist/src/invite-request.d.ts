export declare const INVITE_SIGN_DOMAIN = "orcie-d98-invites\n";
export declare const INVITE_REQUEST_SKEW_S = 30;
export interface InviteRequestParts {
    readonly method: string;
    /** The path only, no query: `/api/v1/invites`, `/api/v1/mailbox`, `/api/v1/invites/<id>/decline`. */
    readonly path: string;
    /** Seconds since the epoch. */
    readonly iat: number | string;
    /** 16 to 128 characters of base64url, used once. */
    readonly nonce: string;
    /** The exact bytes of the request body (empty for GET and DELETE). */
    readonly body: Uint8Array;
}
/** The bytes the instance key signs. */
export declare function inviteRequestMessage(p: InviteRequestParts): Uint8Array;
/** The four headers a signed request carries. `signature` is the base64url Ed25519 signature over `inviteRequestMessage`. */
export declare function inviteRequestHeaders(instanceId: string, p: Pick<InviteRequestParts, "iat" | "nonce">, signature: string): Record<string, string>;
