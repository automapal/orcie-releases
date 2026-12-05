// Requests for input and approvals, "Needs you" (spec 05, U6). Contract only: the routes answer 501 until the server lands.
//
// Agent tools (refused never for taint, spec 05.2: a request made in a tainted turn is stored with tainted: true):
//   ask_owner {kind, title, body?, options?, urgency?, action?, conversationId?}  -> RequestView
//     decision: 2 to 6 unique options, each at most 40 characters. input: options optional. approval: `action` required, options
//     not allowed (they are always approve/deny). fyi: no options, no action. Unknown keys: refused. Asking the same title again
//     while that request is open returns the open one, if it is the same kind with the same action and options (else refused); a
//     repeat from a tainted turn marks the open one tainted (never the reverse). Limits: 10 open per agent, 20 asks per hour.
//   check_request {id}           -> RequestView, the agent's own requests only
//   use_approval {id, action}    -> {used: true}; own approved request, unused, unexpired, and `action` byte-equal to the one
//     approved. Single use; any other case is refused with a reason.
// An agent can never answer, snooze, dismiss or approve a request. A chat message never answers one.
export const REQUEST_KINDS = ["decision", "approval", "input", "fyi"];
export const REQUEST_STATES = ["open", "snoozed", "answered", "dismissed", "expired", "fyi"];
export const REQUEST_URGENCIES = ["low", "normal", "high"];
export const REQUEST_LIMITS = {
    titleMax: 120, bodyMax: 4000, optionsMin: 2, optionsMax: 6, optionMax: 40, actionMax: 500, answerTextMax: 2000,
    openPerAgent: 10, asksPerHour: 20, snoozeMinMinutes: 5, snoozeMaxMinutes: 7 * 24 * 60, approvalHours: 24, historyMax: 200,
};
