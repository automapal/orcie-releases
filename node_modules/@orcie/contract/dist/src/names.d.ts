export declare const NAME_MIN = 3;
export declare const NAME_MAX = 32;
/** The public suffix the names live under: `{name}.user.orcie.automapal.com` (owner's rule). Infrastructure (the cloud, `relay.`,
 *  the site) stays directly under orcie.automapal.com, so no name can ever be an infrastructure host. */
export declare const NAME_DOMAIN = "user.orcie.automapal.com";
/**
 * D101 (c4-rooms.md §3.2): the cloud's name statement, `GET /api/v1/names/{name}/statement`: a compact JWS with this `typ`,
 * signed by a key in the root-signed list, payload `{iss, name, instance_id, public_key, iat, exp}`. The `typ` sits in the
 * signed header and every verifier requires its own, so a statement can't pass as a sign-in assertion or a key list.
 */
export declare const NAME_STATEMENT_TYP = "orcie-name+jwt";
/** A statement lives at most this long (and never past its signing key's expiry). */
export declare const NAME_STATEMENT_TTL_S = 3600;
/** Names nobody may claim: the obvious impersonation targets and operational words (kept as a second guard; the `user.`
 *  suffix already keeps names off infrastructure hosts). */
export declare const NAME_RESERVED: readonly string[];
export type NameCheck = "ok" | "name_invalid" | "name_reserved";
/** One DNS label of 3 to 32 characters: `a-z`, `0-9` and inner `-`, never `--` at positions 3 and 4 (punycode lookalikes). */
export declare function checkName(name: unknown): NameCheck;
/** Every refusal code the cloud's pages and routes use. The error page has fixed text for each and a generic page otherwise. */
export declare const CLOUD_ERROR_CODES: readonly ["name_taken", "name_reserved", "name_invalid", "name_held", "rate_limited", "code_invalid", "redirect_invalid", "request_expired", "refused", "wrapping_key_retired"];
export type CloudErrorCode = (typeof CLOUD_ERROR_CODES)[number];
