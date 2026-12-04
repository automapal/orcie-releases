import type { SessionBodyJson, TooManyAttemptsJson } from "../gen/orcie/v1/session_pb.js";
import type { SessionBodyPersonState, SessionBodyRole, TooManyAttemptsError } from "../gen/rules.js";
import type { Wire } from "./wire.js";
export type PersonRole = SessionBodyRole;
/** Generated from proto/orcie/v1/session.proto; see the comments there. */
export type SessionBody = Omit<Wire<SessionBodyJson>, "role" | "personState"> & {
    readonly role: PersonRole;
    readonly personState: SessionBodyPersonState;
};
/** Every locked 2FA attempt, whichever limit tripped: 429 with this body (spec 04 section 2). */
export type TooManyAttempts = Omit<Wire<TooManyAttemptsJson>, "error"> & {
    readonly error: TooManyAttemptsError;
};
/** Sent as `X-CSRF-Token`. */
export declare const CSRF_HEADER = "x-csrf-token";
