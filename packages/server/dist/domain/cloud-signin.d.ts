import { type KeyObject } from "node:crypto";
export declare const CLOUD_ISSUER = "https://orcie.automapal.com";
export declare const KEY_MAX_LIFETIME_S: number;
export declare const ASSERTION_MAX_LIFETIME_S = 120;
export declare const DRIFT_S = 30;
/**
 * D69 (QA): a list signed more than 48 hours ago is refused, when fetched and when held. The cloud serves a list signed for each
 * day, so an instance that can't refresh for two days stops offering Google sign-in rather than trust old keys.
 */
export declare const KEY_LIST_MAX_AGE_S: number;
/**
 * D69 (QA): the lowest list version this release accepts, when fetched and when held. Versions are the signing time in Unix
 * seconds × 100 plus the day's index (tools/cloud-root.mjs). Raise it in a release after a revocation, so a list from before
 * it is refused even by an instance that holds one. 179608320000 is 2026-12-01T00:00Z: no list was signed before that.
 */
export declare const KEY_LIST_MIN_VERSION = 179608320000;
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
/**
 * The signing-key list, if the pinned root key signed it, every key has an expiry within 8 days of signing, it was signed at
 * most 48 hours ago and not in the future (beyond the drift), and its version is at least this release's minimum.
 */
export declare function verifyKeyList(token: string, root: KeyObject, nowS: number, minVersion?: number): Checked<KeyList>;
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
/**
 * The list's keys that haven't expired. Sign-in with Google is offered only while there is one. A held list is checked again
 * here, every time (D69): one signed over 48 hours ago, in the future beyond the drift, or below this release's minimum
 * version has no live keys.
 */
export declare const liveKeys: (list: KeyList | undefined, nowS: number, minVersion?: number) => readonly CloudKey[];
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
export interface NameStatement {
    readonly name: string;
    readonly instanceId: string;
    readonly publicKey: string;
    readonly iat: number;
    readonly exp: number;
}
/**
 * D101 (c4-rooms.md §3.2): the cloud's name statement for `name`, checked through the same chain as a sign-in assertion: a
 * key from a live root-signed list (`liveKeys`), its `kid` required and never a key from the header. Refused: another `typ`,
 * an unknown or expired key, a bad signature, another issuer or name, a malformed instance id or public key, a lifetime over
 * an hour or past the signing key's expiry, issued in the future or expired. The caller pins `instanceId` and `publicKey`.
 */
export declare function verifyNameStatement(token: string, o: {
    keys: readonly CloudKey[];
    name: string;
    nowS: number;
}): Checked<NameStatement>;
