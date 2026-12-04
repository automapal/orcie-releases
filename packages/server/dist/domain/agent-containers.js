import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { claudeContainerEnv } from "../adapters/claude-provider.js";
/**
 * Per-agent container lifecycle: its storage folder, its own token (issued once, spec 02.5) and the one provider token it is
 * allowed to see (D21, D25). Only the Claude provider exists in v1, so every container gets the Claude token.
 */
export function createAgentContainers(opts) {
    const token = (agentId) => opts.credentials.get("agent", agentId);
    let limitsFor = () => undefined;
    const api = {
        token,
        useLimits(fn) { limitsFor = fn; },
        storageDir: (agentId) => join(opts.dataDir, "agents", agentId),
        async recreate(agentId) {
            await opts.runtime.remove(agentId);
            return api.ensure(agentId);
        },
        async retire(agentId) {
            await opts.runtime.remove(agentId);
            opts.credentials.remove("agent", agentId);
        },
        async ensure(agentId) {
            let t = token(agentId);
            if (!t) {
                t = randomBytes(32).toString("hex");
                opts.credentials.put("agent", agentId, t);
            }
            const storageDir = join(opts.dataDir, "agents", agentId);
            mkdirSync(storageDir, { recursive: true, mode: 0o700 });
            return opts.runtime.ensure({
                agentId, image: opts.image, storageDir, env: claudeContainerEnv(opts.credentials, t),
                ...(limitsFor(agentId) ?? { cpus: opts.cpus ?? 1, memoryMb: opts.memoryMb ?? 2048 }), servicePort: 7000,
                ...(opts.user ? { user: opts.user } : {}),
            });
        },
    };
    return api;
}
