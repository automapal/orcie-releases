// GET /api/session: who am I. Callable before the second factor. A revoked, expired or
// unknown session gets the same 401 with no body (spec 04 sections 1 and 4).
/** Sent as `X-CSRF-Token`. */
export const CSRF_HEADER = "x-csrf-token";
