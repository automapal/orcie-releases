/**
 * The listener (ORCIE_EXTERNAL_HOST, an IP literal on loopback or a private network, default 127.0.0.1; ORCIE_EXTERNAL_PORT, default
 * 7790; "off" disables it) is open only while at least one external agent exists. Tokens go in the Authorization header only.
 */
/** The external listener's base path. */
export const EXTERNAL_BASE = "/x/v1";
export const EXTERNAL_LIMITS = {
    textMax: 20_000, waitMaxSeconds: 30, readMax: 200, inboxBatch: 50, denyMax: 100,
    requestsPerMinute: 120, failedAuthPerAddress: 10, lockoutMs: 60_000,
};
