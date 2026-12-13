// The AI providers an agent can run on, and their models (plan row P, P0: owner's rule, 2026-12-04).
//
// Hiring picks a provider, then one of its models. After the hire the model can change to another of the same provider's, and
// the owner can switch the provider (D100) with PUT /api/agents/:id/resources {providerId, model}, on their own: running turns
// finish first and new ones wait, the container restarts on the new provider's image with the same disk, and memory, notes,
// promises, reminders, tasks, vault grants, rooms and history carry over. Checked at once, then 202 {agent} with
// `providerSwitch` ({providerId, model, startedAt, stage: "waiting" | "restarting"}, on AgentView until it ends; an agent event at each
// stage and at the end). Done: audited agent.provider_changed ("<from> <model> -> <to> <model>"), one line in the agent's DM.
// If the container won't start on the new image, the agent stays on its provider, nothing is audited and its DM says so.
// 409 provider_switch_running while a switch or lay-off of the agent runs. Each provider keeps its own session per conversation:
// switching back resumes it, with the messages it missed as history.
//
// GET /api/models (owner only) -> ModelsView: every shipped provider, signed in or not, with its built-in models; a signed-in
// provider's list is narrowed to the models its account offers, when that is known (D68).
//
// Refusals (400, `code`):
//   model_not_for_provider  POST /api/agents, HR's hire_agent or PUT /api/agents/:id/resources with a model that is not one of
//                           the provider's (the agent's own provider for a model change, the new one for a switch).
//   provider_via_resources  PATCH /api/agents/:id naming `providerId` (D100: the switch is PUT /resources). Never silently ignored.
//   provider_not_signed_in  a hire (POST /api/agents or HR's hire_agent), or a switch, to a provider that isn't signed in.
// A switch that isn't exactly {providerId, model}, or names a provider nobody ships, gets 400 bad_resources; naming the agent's
// own provider is no change (the rest of the body applies as usual).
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
    // D103: runs the Gemini CLI, signed in with the owner's Google account ("Login with Google"). Models the pinned CLI (0.73.0) knows;
    // narrowed to what the account offers when that is known.
    // D112: Claude Code against OpenRouter's Anthropic-compatible API, signed in with the owner's OpenRouter key. OpenRouter's own ids;
    // the picker narrows this to OpenRouter's model list when it can be read.
    openrouter: { name: "OpenRouter", models: ["anthropic/claude-sonnet-4.5", "openai/gpt-5", "google/gemini-2.5-pro", "deepseek/deepseek-chat-v3.1"], accountList: true },
    gemini: { name: "Gemini", models: ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-3-pro-preview", "gemini-3-flash-preview"] },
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
