import { type KeyObject } from "node:crypto";
export declare const CLOUD_ISSUER = "https://orcie.automapal.com";
export declare const KEY_MAX_LIFETIME_S: number;
export declare const ASSERTION_MAX_LIFETIME_S = 120;
export declare const DRIFT_S = 30;
export type Purpose = "signin" | "link";
export interface CloudKey {
    readonly kid: string;
    readonly key: KeyObject; /** Seconds since the epoch. */
    readonly exp: number;
}
export interface KeyList {
    readonly version: number;
    readonly iat: number;
    readonly keys: readonly CloudKey[];
}
export interface CloudClaims {
    readonly sub: string;
    readonly email: string;
    readonly emailVerified: boolean;
    readonly name: string;
    readonly jti: string;
    readonly exp: number;
}
export type Checked<T> = {
    ok: true;
    value: T;
} | {
    ok: false;
    reason: string;
};
/** An Ed25519 public key from its raw 32 bytes (base64url). */
export declare function ed25519Key(x: string): KeyObject | undefined;
/** The signing-key list, if the pinned root key signed it and every key has an expiry within 8 days of signing. */
export declare function verifyKeyList(token: string, root: KeyObject, nowS: number): Checked<KeyList>;
/**
 * Whether a newly fetched list may replace the one held: only a higher version, or the very same list again. A stale cache or
 * proxy can't bring back revoked keys.
 */
export declare function acceptsKeyList(held: {
    version: number;
    token: string;
} | undefined, next: {
    version: number;
    token: string;
}): boolean;
/** The list's keys that haven't expired. Sign-in with Google is offered only while there is one. */
export declare const liveKeys: (list: KeyList | undefined, nowS: number) => readonly CloudKey[];
/**
 * The sign-in assertion. `useJti` is called last, only when everything else holds: it records the id until `exp` and returns
 * false if it was seen before (single use, surviving restarts: the store is SQLite).
 */
export declare function verifyAssertion(token: string, o: {
    keys: readonly CloudKey[];
    instanceId: string;
    purpose: Purpose;
    nonce: string;
    nowS: number;
    useJti(jti: string, exp: number): boolean;
}): Checked<CloudClaims>;
