// Owner two-factor, TOTP (spec 04 section 2). All routes need a signed-in owner session; they work before the second factor.
/** Seconds in the uniform `retryAfter` of a lockout refusal. */
export const TWO_FACTOR_RETRY_AFTER = 900;
