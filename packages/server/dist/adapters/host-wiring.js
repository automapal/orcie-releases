// D114: everything a host agent needs, built from the server's own store and switch. Author: automapal-backend-dev.
// The server builds this when it is given `hostAgents` (main.ts, on a Mac with tmux and Claude Code): the tmux sessions, the
// session-bound tunnel keys, the host provider and the tunnel's checks. A session's key is made when the session starts and
// dropped when it stops, so a session from an earlier server run (whose key this run never made) is ended and started fresh.
// Slice 2: the PreToolUse hook asks Orcie's hook decision endpoint (host-hook.ts) with the session's key, inside an Orcie turn only.
import { chmodSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHostSessions, createTmuxBridge } from "../domain/host-agents.js";
import { createHostProvider } from "./host-provider.js";
import { createHostKeys } from "./host-tunnel.js";
import { createHostTurns, HOST_PRE_HOOK } from "./host-hook.js";
import { execRunner, hostAgentDir, hostLaunch, privateTempFiles, readTranscript, seedClaudeConfig, writeHostMcpConfig, writeHostSettings } from "./host-tmux.js";
import { anthropicRules, createModelLimiter } from "./model-proxy.js";
/** The post-hook does nothing yet; the pre-hook asks Orcie (HOST_PRE_HOOK). */
const NO_OP_POST_HOOK = "process.exit(0);\n";
function writeHookScripts(dataDir) {
    const dir = join(dataDir, "host-agents", "hooks");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    chmodSync(dir, 0o700);
    const put = (name, text) => { const p = join(dir, name); rmSync(p, { force: true }); writeFileSync(p, text, { mode: 0o400, flag: "wx" }); return p; };
    return { pre: put("pre-tool.cjs", HOST_PRE_HOOK), post: put("post-tool.cjs", NO_OP_POST_HOOK) };
}
export function createHostWiring(d) {
    const keys = createHostKeys();
    const hooks = writeHookScripts(d.dataDir);
    const issued = new Set();
    const runner = d.cfg.runner ?? execRunner();
    const tmpFor = (agentId) => privateTempFiles(join(hostAgentDir(d.dataDir, agentId), "tmp"));
    // One bridge per call site is cheap; the temp files go in the typing agent's own folder.
    const bridgeFor = (agentId) => createTmuxBridge({ runner, tempFile: tmpFor(agentId), sleep: (ms) => new Promise((r) => setTimeout(r, ms)), ...(d.cfg.tmux ? { tmux: d.cfg.tmux } : {}) });
    const bridge = new Proxy({}, { get: (_t, prop) => (agentId, ...rest) => bridgeFor(agentId)[prop](agentId, ...rest) });
    const settings = (agentId) => writeHostSettings(hostAgentDir(d.dataDir, agentId), { node: d.cfg.node, preHook: hooks.pre, postHook: hooks.post });
    const inner = createHostSessions({
        bridge,
        launch(agentId) {
            const a = d.agent(agentId);
            if (!a || !d.enabled())
                return undefined;
            // QA on 6077e4a2: every start (a turn, Restart, a crash restart) re-checks the hire folder rule; a folder hired before it starts nothing.
            if (d.folderRefusal?.(a.folder)) {
                d.audit("host.folder_refused", agentId, "the folder breaks the hire rule");
                return undefined;
            }
            const dir = hostAgentDir(d.dataDir, agentId);
            const key = keys.issue(agentId);
            issued.add(agentId);
            seedClaudeConfig(join(dir, "config"), a.folder, key);
            const mcpConfigPath = d.mcpUrl ? writeHostMcpConfig(dir, { url: d.mcpUrl(), sessionKey: key }) : undefined;
            const l = hostLaunch({ claude: d.cfg.claude, dir, settingsPath: settings(agentId), baseUrl: d.baseUrl(), sessionKey: key, model: a.model, hookUrl: d.hookUrl(), ...(mcpConfigPath ? { mcpConfigPath } : {}) });
            return { folder: a.folder, command: l.command, env: l.env };
        },
        audit: (kind, agentId) => d.audit(kind, agentId),
    });
    const sessions = {
        state: (id) => inner.state(id),
        async start(id) {
            // A session left by an earlier run has a key this run never made: end it, so the new one gets a key of its own.
            if (!issued.has(id) && await bridge.alive(id))
                await bridge.stop(id);
            return inner.start(id);
        },
        async stop(id) { await inner.stop(id); keys.revoke(id); issued.delete(id); },
        check: (id) => inner.check(id),
        known: () => inner.known(),
    };
    const turn = {
        bridge,
        transcript: (agentId) => readTranscript(join(hostAgentDir(d.dataDir, agentId), "config")),
        sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
        now: () => Date.now(),
    };
    const turns = createHostTurns();
    const provider = createHostProvider({ sessions, turn, turns, enabled: d.enabled, freshSettings: (id) => { settings(id); } });
    const rules = anthropicRules();
    const tunnel = {
        keys,
        fetch: (...a) => fetch(...a),
        agent: (id) => { const a = d.agent(id); return a ? { hiredModel: a.model, rules, webAllowed: a.webAllowed } : undefined; },
        enabled: d.enabled,
        credential: d.credential,
        limiter: createModelLimiter(),
        audit: (id, detail) => d.audit("model.call", id, detail),
    };
    const hook = { keys, turns, files: (id) => { const a = d.agent(id); return a ? { folder: a.folder, dataDir: d.dataDir } : undefined; }, enabled: d.enabled, isHost: (id) => d.agent(id) !== undefined, audit: (id, detail) => d.audit("host.tool", id, detail) };
    return { sessions, provider, tunnel, hook };
}
