import { defaultModel, PROVIDERS } from "@orcie/contract";
import { offeredModels } from "./provider-models.js";
export function createProviderRegistry() {
    const providers = new Map();
    return {
        register(p) {
            if (providers.has(p.id))
                throw new Error(`provider already registered: ${p.id}`);
            providers.set(p.id, p);
        },
        ids: () => [...providers.keys()].sort(),
        remove: (id) => void providers.delete(id),
        defaultModel: (id) => defaultModel(id) ?? providers.get(id)?.defaultModel,
        async models(id) {
            const builtIn = PROVIDERS[id]?.models ?? [];
            const account = await providers.get(id)?.accountModels?.().catch(() => undefined);
            return PROVIDERS[id]?.accountList && account && account.length > 0 ? account : offeredModels(builtIn, account);
        },
        async resolve(id) {
            const provider = providers.get(id);
            if (!provider)
                return { ok: false, reason: "unknown-provider" };
            let state;
            try {
                state = await provider.checkLogin();
            }
            catch {
                return { ok: false, reason: "login-required" };
            }
            return state === "ok" ? { ok: true, provider } : { ok: false, reason: "login-required" };
        },
    };
}
