export declare const REQUEST_KINDS: readonly ["decision", "approval", "input", "fyi"];
export type RequestKind = (typeof REQUEST_KINDS)[number];
export declare const REQUEST_STATES: readonly ["open", "snoozed", "answered", "dismissed", "expired", "fyi"];
export type RequestState = (typeof REQUEST_STATES)[number];
export declare const REQUEST_URGENCIES: readonly ["low", "normal", "high"];
export type RequestUrgency = (typeof REQUEST_URGENCIES)[number];
export declare const REQUEST_LIMITS: {
    readonly titleMax: 120;
    readonly bodyMax: 4000;
    readonly optionsMin: 2;
    readonly optionsMax: 6;
    readonly optionMax: 40;
    readonly actionMax: 500;
    readonly answerTextMax: 2000;
    readonly openPerAgent: 10;
    readonly asksPerHour: 20;
    readonly snoozeMinMinutes: 5;
    readonly snoozeMaxMinutes: number;
    readonly approvalHours: 24;
    readonly historyMax: 200;
};
/** The owner's answer: one option by its position, or free text (input and decision only). */
export type RequestAnswer = {
    readonly option: number;
} | {
    readonly text: string;
};
/**
 * One request as the owner sees it. All text is the agent's: show it as plain text only. `tainted` means it was asked while the
 * agent was handling a member's message or a web page; show "made while handling a member's message", and for an approval a
 * warning next to Approve.
 */
export interface RequestView {
    /** Increasing. Shown as #id. */
    readonly id: number;
    readonly agentId: string;
    /** Where the answer is delivered; the agent's owner DM when the agent named none. */
    readonly conversationId: string;
    readonly kind: RequestKind;
    readonly state: RequestState;
    readonly urgency: RequestUrgency;
    readonly title: string;
    readonly body?: string;
    /** decision and input: the agent's labels; approval: always ["approve", "deny"]. */
    readonly options?: readonly string[];
    /** approval only: the exact action text the grant is bound to. */
    readonly action?: string;
    readonly tainted?: true;
    readonly createdAt: string;
    /** Open approvals expire 24 hours after creation. */
    readonly expiresAt?: string;
    /** While snoozed: when it comes back as open. */
    readonly snoozedUntil?: string;
    readonly answer?: RequestAnswer;
    readonly answeredAt?: string;
    /** approval answered "approve": whether the agent has used the grant, and when the unused grant expires. */
    readonly grant?: {
        readonly used: boolean;
        readonly expiresAt: string;
    };
}
/**
 * GET /api/requests, owner only (2FA-passed session). Query: `state` = open (default; sorted by urgency then age) | snoozed |
 * history (answered, dismissed, expired; newest first, up to 200) | fyi | all; optional `agentId`. `openCount` counts open
 * requests only, never snoozed or fyi, and is what the Needs you bell shows.
 */
export interface RequestListBody {
    readonly requests: readonly RequestView[];
    readonly openCount: number;
}
/**
 * POST /api/requests/:id/answer: exactly one of {option} or {text}. Approvals take {option} only (0 approve, 1 deny). Refusals:
 * 400 bad_answer (unknown keys, both or neither, option out of range, text on an approval, text over 2000), 404 not_found,
 * 409 already_answered (also dismissed or expired). Returns the updated RequestView. The answer is posted once into the
 * request's conversation as the owner, tagged by the server with the request id and the chosen option only (never the agent's
 * title or labels: lead's G1 ruling); free text goes in as written. If the request was tainted, so is the answer message.
 */
export type AnswerRequestBody = RequestAnswer;
/** POST /api/requests/:id/snooze {minutes}: 5 to 10080. Returns the RequestView. 409 if not open. */
export interface SnoozeRequestBody {
    readonly minutes: number;
}
/** POST /api/requests/:id/dismiss {}: any state but answered. Posts a one-line system notice to the agent. Returns the RequestView. */
export type DismissRequestBody = Record<string, never>;
