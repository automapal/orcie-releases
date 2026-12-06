// The AI providers an agent can run on, and their models (plan row P, P0: owner's rule, 2026-12-04).
//
// Hiring picks a provider, then one of its models. After the hire the provider is fixed: the model can change only to another
// of the same provider's models, and switching provider means hiring a new agent.
//
// GET /api/models (owner only) -> ModelsView: every shipped provider, signed in or not, with its built-in models; a signed-in
// provider's list is narrowed to the models its account offers, when that is known (D68).
//
// Refusals (400, `code`):
//   model_not_for_provider  POST /api/agents, HR's hire_agent or PUT /api/agents/:id/resources with a model that is not one of
//                           the provider's (the agent's own provider for a change).
//   provider_fixed          any body that sets or changes `providerId` after the hire: PATCH /api/agents/:id and
//                           PUT /api/agents/:id/resources. Never silently ignored.
//   provider_not_signed_in  a hire (POST /api/agents or HR's hire_agent) for a provider that isn't signed in.
// HR's hire_agent gets the same refusals as tool errors, with the code at the start of the message.
//
// Existing agents: a model the owner chose and the provider accepted stays valid. The agent moves to its provider's default
// model (one `agent.model_reset` audit row and a note in its direct message) only
//   (a) at start-up, when its stored model is in another provider's built-in list, or
//   (b) when a turn fails because the provider itself reports the model doesn't exist (P0b).
// A fetched list, or a failed fetch, never resets anything. An agent whose provider is signed out keeps its record; its turns
// are refused until the owner signs in again.
/**
 * The providers this release ships, by id. P2 adds grok. OpenAI (P1) runs the Codex CLI and lists only models that passed the
 * entry tests (gpt-5.5); a server offers it only once setup has built the Codex image and the owner has signed in with ChatGPT (D49).
 */
export const PROVIDERS = {
    claude: { name: "Claude", models: ["sonnet", "opus", "haiku"] },
    // gpt-5.5 is refused for Codex on a ChatGPT login; the ChatGPT /codex/models list for the owner offers gpt-6-luna and
    // gpt-5.6-luna (not gpt-6-sol, the CLI default). The server narrows this list to what the signed-in account offers (D68).
    openai: { name: "OpenAI", models: ["gpt-6-luna", "gpt-5.6-luna"], retired: ["gpt-5.5", "gpt-6-sol"] },
};
export const defaultModel = (providerId) => PROVIDERS[providerId]?.models[0];
/**
 * Claude sign-in by pasted token (D59 step 1). The owner runs `claude setup-token` on any computer and pastes what it prints.
 *
 * PUT /api/providers/claude with exactly `{ "token": string }` -> 204, no body; nothing about the token ever comes back. The new
 *   token is used on each agent's next turn, with no restart: agents shown as `provider_signed_out` clear at once (a status event).
 * DELETE /api/providers/claude -> 204 signs out.
 * Both: owner only (session, CSRF) and two-step sign-in set up and passed (403 `2fa_required`). The terminal command
 *   `orcie provider signin claude` stays for owners without two-step sign-in.
 * Refusals (`code`, none ever repeating the input): 403 `2fa_required`; 400 `token_invalid` (fails the check below);
 *   400 `bad_request` (any other field, not JSON, or a raw body over CLAUDE_TOKEN_BODY_MAX bytes, refused before cleaning);
 *   404 `provider_unknown`.
 * Audited: `provider.signed_in` / `provider.signin_failed` / `provider.signed_out`, with the provider id only.
 *
 * Page, server and CLI check the same way: `normalizeClaudeToken`, then CLAUDE_TOKEN_PATTERN. Only subscription (`oat`) tokens:
 * an API key (`sk-ant-api…`) is refused, so billing never moves from the subscription to an API account without a choice.
 */
export const CLAUDE_TOKEN_PATTERN = /^sk-ant-oat\d{2}-[A-Za-z0-9_-]{20,}$/;
export const CLAUDE_TOKEN_MAX = 2000;
export const CLAUDE_TOKEN_BODY_MAX = 8192;
/** Removes ASCII whitespace anywhere (a trailing newline, a terminal's line wraps). Nothing else is changed or "fixed". */
export const normalizeClaudeToken = (s) => s.replace(/[ \t\r\n\f\v]+/g, "");
/** True when the cleaned value is a Claude subscription token as `claude setup-token` prints it. */
export const isClaudeToken = (cleaned) => cleaned.length <= CLAUDE_TOKEN_MAX && CLAUDE_TOKEN_PATTERN.test(cleaned);
/** The fixed text for `token_invalid`: says what's expected, never what was sent. */
export const CLAUDE_TOKEN_HINT = "Paste the token that `claude setup-token` printed (it starts with sk-ant-oat).";
