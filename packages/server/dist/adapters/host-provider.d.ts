import type { AiProvider } from "../ports.js";
import { type HostSessions, type HostTurnDeps } from "../domain/host-agents.js";
import type { HostTurns } from "./host-hook.js";
export declare const HOST_PROVIDER = "host";
export declare const HOST_BUSY = "this agent's session on the Mac is busy; the message waits for it";
export declare const HOST_OFF = "host agents are turned off in Settings \u2192 Safety";
/** host_folder_unsafe: hired before the folder rule; the owner hires it again in a safe folder. */
export declare const HOST_FOLDER_UNSAFE = "this agent's folder is in ~/Library, ~/Applications or a hidden folder, where files can run as you later (host_folder_unsafe); lay it off and hire it again in another folder";
export interface HostProviderDeps {
    sessions: HostSessions;
    turn: HostTurnDeps;
    /** Slice 2: the running turn's decision, for the hook endpoint. Unset (tests), no tool is ever allowed. */
    turns?: HostTurns;
    /** The Settings switch (D114, off by default): read at every turn. */
    enabled(): boolean;
    /** Writes the per-turn settings file (read-only, in Orcie's data folder) before the batch is typed in. */
    freshSettings(agentId: string): void;
    /** How long one turn may run before it is interrupted (default 30 min). */
    turnMs?: number;
}
export declare function createHostProvider(d: HostProviderDeps): AiProvider;
