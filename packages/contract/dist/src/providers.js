// The AI providers an agent can run on, and their models (plan row P, P0: owner's rule, 2026-12-04).
//
// Hiring picks a provider, then one of its models. After the hire the provider is fixed: the model can change only to another
// of the same provider's models, and switching provider means hiring a new agent.
//
// GET /api/models (owner only) -> ModelsView: every shipped provider, signed in or not, with its built-in models.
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
 * entry tests (gpt-5.5); a server offers it only once setup has built the Codex image and the owner has saved an API key.
 */
export const PROVIDERS = {
    claude: { name: "Claude", models: ["sonnet", "opus", "haiku"] },
    openai: { name: "OpenAI", models: ["gpt-5.5"] },
};
export const defaultModel = (providerId) => PROVIDERS[providerId]?.models[0];
/** An OpenAI API key as the owner pastes it: sk-, then key characters (sk-proj-…, sk-svcacct-… included). */
export const OPENAI_API_KEY_PATTERN = /^sk-[A-Za-z0-9_-]{20,400}$/;
