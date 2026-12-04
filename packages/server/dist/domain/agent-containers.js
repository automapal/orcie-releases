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
    let browserFor = () => false;
    const api = {
        token,
        useLimits(fn) { limitsFor = fn; },
        useBrowser(fn) { browserFor = fn; },
        async stopBrowser(agentId) { try {
            await opts.runtime.stopBrowser?.(agentId);
        }
        catch (e) {
            console.error("browser stop failed:", e instanceof Error ? e.message : "unknown error");
        } },
        async browserLive(agentId) { return opts.runtime.browserLive?.(agentId); },
        async browserControl(agentId, command, timeoutMs) { return opts.runtime.browserControl?.(agentId, command, timeoutMs); },
        storageDir: (agentId) => join(opts.dataDir, "agents", agentId),
        async recreate(agentId) {
            await opts.runtime.remove(agentId);
            return api.ensure(agentId);
        },
        async halt(agentId) {
            // Resolves only once the container is confirmed not running; a stop that fails on a live container throws (QA, 6a841b5).
            try {
                await opts.runtime.stop(agentId);
            }
            catch (e) {
                if ((await opts.runtime.inspect(agentId)).state === "running")
                    throw e;
            }
            if ((await opts.runtime.inspect(agentId)).state === "running")
                throw new Error("the agent's container is still running");
        },
        async engine() { try {
            return await opts.runtime.engine?.();
        }
        catch {
            return undefined;
        } },
        async setLimits(agentId, l) {
            if ((await opts.runtime.inspect(agentId)).state === "missing")
                return;
            await opts.runtime.setLimits(agentId, l);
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
            // The browser's storage is its own folder, outside the agent's: the agent's container never has the path (B2).
            const browserDir = join(opts.dataDir, "browser", agentId);
            const browser = opts.browser && browserFor(agentId) ? (mkdirSync(browserDir, { recursive: true, mode: 0o700 }), { ...opts.browser, storageDir: browserDir }) : undefined;
            return opts.runtime.ensure({
                ...(browser ? { browser } : {}),
                agentId, image: opts.image, storageDir, env: claudeContainerEnv(opts.credentials, t),
                ...(limitsFor(agentId) ?? { cpus: opts.cpus ?? 1, memoryMb: opts.memoryMb ?? 2048 }), servicePort: 7000,
                ...(opts.user ? { user: opts.user } : {}),
            });
        },
    };
    return api;
}
