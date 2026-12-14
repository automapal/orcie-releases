import type { AiProvider } from "../ports.js";
import { type HostSessions, type HostTurnDeps } from "../domain/host-agents.js";
export declare const HOST_PROVIDER = "host";
export declare const HOST_OFF = "host agents are turned off in Settings \u2192 Safety";
export interface HostProviderDeps {
    sessions: HostSessions;
    turn: HostTurnDeps;
    /** The Settings switch (D114, off by default): read at every turn. */
    enabled(): boolean;
    /** Writes the per-turn settings file (read-only, in Orcie's data folder) before the batch is typed in. */
    freshSettings(agentId: string): void;
    /** How long one turn may run before it is interrupted (default 30 min). */
    turnMs?: number;
}
export declare function createHostProvider(d: HostProviderDeps): AiProvider;
