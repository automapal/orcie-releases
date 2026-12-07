import { type KeyObject } from "node:crypto";
/**
 * Automapal's Google OAuth client id: the `aud` of every token the instance accepts. Public (it is in every sign-in URL), not
 * a secret; the secret stays on the cloud. Pinned in the release like CLOUD_ROOT_PUBLIC; it equals the cloud's ORCIE_CLOUD_GOOGLE_CLIENT_ID.
 */
export declare const GOOGLE_CLIENT_ID = "504378860279-n2suloh25ueqf8i4riha8kgg43vmr4ij.apps.googleusercontent.com";
export declare const GOOGLE_ISSUERS: readonly ["https://accounts.google.com", "accounts.google.com"];
/** D84: a token older than this is refused even while Google's `exp` (an hour) still holds. */
export declare const ID_TOKEN_MAX_AGE_S: number;
export declare const ID_TOKEN_DRIFT_S = 30;
export interface GoogleIdentity {
    readonly sub: string;
    readonly email: string;
    readonly name: string;
    readonly iat: number;
}
export type IdTokenCheck = {
    ok: true;
    value: GoogleIdentity;
} | {
    ok: false;
    reason: string;
    kid?: string;
};
/** The `kid` a token names, for the key fetcher, only when the header is well formed and asks for RS256. */
export declare function idTokenKid(token: string): string | undefined;
export declare function verifyGoogleIdToken(token: string, o: {
    keys: ReadonlyMap<string, KeyObject>;
    clientId: string;
    nonce: string;
    nowS: number;
}): IdTokenCheck;
