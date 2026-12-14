import { RESTRICTED_UNSUPPORTED } from "../domain/turns.js";
import { runHostTurn, sessionName } from "../domain/host-agents.js";
export const HOST_PROVIDER = "host";
export const HOST_BUSY = "this agent's session on the Mac is busy; the message waits for it";
export const HOST_OFF = "host agents are turned off in Settings → Safety";
/** host_folder_unsafe: hired before the folder rule; the owner hires it again in a safe folder. */
export const HOST_FOLDER_UNSAFE = "this agent's folder is in ~/Library, ~/Applications or a hidden folder, where files can run as you later (host_folder_unsafe); lay it off and hire it again in another folder";
export function createHostProvider(d) {
    return {
        id: HOST_PROVIDER,
        defaultModel: "sonnet",
        async signIn() { },
        async checkLogin() { return d.enabled() ? "ok" : "missing"; },
        runTurn(input) {
            let done = () => undefined;
            const session = new Promise((r) => { done = r; });
            const ref = { providerId: HOST_PROVIDER, value: sessionName(input.agentId) };
            async function* run() {
                try {
                    if (!d.enabled())
                        throw new Error(HOST_OFF);
                    if (input.restricted === true)
                        throw new Error(RESTRICTED_UNSUPPORTED);
                    const st = await d.sessions.start(input.agentId);
                    if (st !== "running")
                        throw new Error("this agent's session on the Mac isn't running; restart it from the agent's menu");
                    // QA on 025dcd19: another conversation's turn of this agent is running; this one waits (it never rewrites the running
                    // session's settings, takes over its tool handler or interrupts it).
                    const end = d.turns?.begin(input.agentId, input.decide, input.onToolCall);
                    if (d.turns && !end)
                        throw new Error(HOST_BUSY);
                    const onAbort = () => { void d.turn.bridge.interrupt(input.agentId); };
                    try {
                        d.freshSettings(input.agentId);
                        input.signal?.addEventListener("abort", onAbort, { once: true });
                        const r = await runHostTurn(d.turn, input.agentId, input.prompt, d.turnMs ?? 30 * 60_000);
                        if (!r.ok) {
                            if (r.reason === "busy")
                                throw new Error(HOST_BUSY);
                            if (r.reason === "no_reply")
                                return;
                            throw new Error(`the host session did not answer (${r.reason})`);
                        }
                        yield { type: "text", text: r.text };
                    }
                    finally {
                        end?.();
                        input.signal?.removeEventListener("abort", onAbort);
                    }
                }
                finally {
                    done(ref);
                }
            }
            return Object.assign(run(), { session });
        },
    };
}
