// D112: the OpenRouter provider. Its agents run Claude Code in the Claude image against OpenRouter's Anthropic-compatible API; the CLI's
// model calls come through the server (D46), which checks them with openrouterRules and adds the owner's OpenRouter key. The key is
// stored like the other provider credentials and never enters a container. The rules follow the provider, not the program: a turn of
// this provider is `limited` (no vault, no browser outside relaxed mode, D102) even though the runner is Claude's.
import { createModelLimiter, OPENROUTER_KEY, openrouterRules } from "./model-proxy.js";
import { runContainerTurn } from "./claude-provider.js";
import { openrouterModelsReader } from "./openrouter-models.js";
export const OPENROUTER_PROVIDER_ID = "openrouter";
export const OPENROUTER_KEY_HINT = "paste an OpenRouter API key (it starts with sk-or-v1-)";
/** The pasted key with ASCII whitespace removed, if it is one; undefined otherwise. Never echoed. */
export const cleanOpenRouterKey = (raw) => { const k = raw.replace(/[\s]+/g, ""); return OPENROUTER_KEY.test(k) ? k : undefined; };
export function createOpenRouterProvider(opts) {
    const doFetch = opts.fetch ?? fetch;
    const limiter = createModelLimiter();
    const rules = openrouterRules(opts.modelUpstream);
    const accountModels = openrouterModelsReader({ fetch: doFetch, ...(opts.modelUpstream ? { base: opts.modelUpstream } : {}) });
    return {
        id: OPENROUTER_PROVIDER_ID,
        async signIn() { throw new Error("add your OpenRouter key in Settings → AI providers, or with `orcie provider signin openrouter --key`"); },
        accountModels,
        async checkLogin() { return opts.credentials.get("provider", OPENROUTER_PROVIDER_ID) ? "ok" : "missing"; },
        runTurn: (input) => runContainerTurn({ providerId: OPENROUTER_PROVIDER_ID, runtime: opts.runtime, agentToken: opts.agentToken, fetch: doFetch, limiter,
            credential: () => opts.credentials.get("provider", OPENROUTER_PROVIDER_ID), rules, ...(opts.modelAudit ? { modelAudit: opts.modelAudit } : {}), ...(opts.modelLog ? { modelLog: opts.modelLog } : {}) }, input),
    };
}
/** The web sign-in for OpenRouter: PUT /api/providers/openrouter {token} stores a key (the field keeps Claude's name), DELETE signs out. */
export function openrouterProviderKeys(credentials) {
    return {
        check: cleanOpenRouterKey,
        hint: OPENROUTER_KEY_HINT,
        paste: (key) => credentials.put("provider", OPENROUTER_PROVIDER_ID, key),
        remove: () => credentials.remove("provider", OPENROUTER_PROVIDER_ID),
        kind: () => undefined,
    };
}
