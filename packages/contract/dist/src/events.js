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
        case "agent-container-down":
        case "provider-limit":
        case "guest-tools-refused":
            return false;
        default:
            return assertNever(code);
    }
}
export const ACTIVITY_END_REASONS = ["refused", "error"];
export const isActivityEndReason = (v) => typeof v === "string" && ACTIVITY_END_REASONS.includes(v);
/** Events only the owner's stream carries; a member's stream must drop them. */
export const OWNER_ONLY_EVENT_TYPES = ["activity", "pause", "request", "browser", "hire_plan", "access", "notices", "invites"];
/** Compile-time exhaustiveness helper for clients: `default: return assertNever(ev)`. */
export function assertNever(value) {
    throw new Error(`unhandled stream event: ${JSON.stringify(value)}`);
}
