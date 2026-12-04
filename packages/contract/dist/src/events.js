/** Codes a member may ever see. Owner-only codes must be replaced or withheld for members. */
export function noticeVisibleToMembers(code) {
    switch (code) {
        case "paused-fan-out":
        case "agent-failed":
        case "agent-unavailable":
            return true;
        case "approval-expired":
        case "budget-stop":
        case "provider_signed_out":
            return false;
        default:
            return assertNever(code);
    }
}
/** Events only the owner's stream carries; a member's stream must drop them. */
export const OWNER_ONLY_EVENT_TYPES = ["activity", "pause", "request", "browser"];
/** Compile-time exhaustiveness helper for clients: `default: return assertNever(ev)`. */
export function assertNever(value) {
    throw new Error(`unhandled stream event: ${JSON.stringify(value)}`);
}
