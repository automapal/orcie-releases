import type { BrowserOff, Clock } from "../ports.js";
export type SidecarStatus = "running" | "stopped" | "wrong_profile" | "start_failed" | "no_capacity";
/** What the manager needs from the containers (AgentContainers implements these). */
export interface SidecarPort {
    startBrowser(agentId: string): Promise<void>;
    removeBrowser(agentId: string): Promise<void>;
    browserControl(agentId: string, command: Record<string, unknown>, timeoutMs?: number): Promise<Record<string, unknown> | undefined>;
    freeMemoryMb(): Promise<number | undefined>;
}
export interface BrowserSidecars {
    /** For one turn: whether the agent has its browser for it. Call `release` when the turn ends, whatever happened. */
    lease(agentId: string): Promise<{
        ok: boolean;
        release: () => void;
    }>;
    /** One idle-stop pass at the clock's current time. */
    sweep(): Promise<void>;
    /** Removes the agent's sidecar now (pause, browser switched off, laid off); waits for a start in progress. */
    remove(agentId: string): Promise<void>;
    /** The owner switched the browser off or on again: the sidecar goes, and a wrong_profile or no-room mark is forgotten. */
    reset(agentId: string): Promise<void>;
    /** The page's status for an agent with its browser on (contract AgentBrowserStatus, without "off"). */
    status(agentId: string): SidecarStatus;
    running(): string[];
}
export declare const BROWSER_MAX_DEFAULT = 10;
export declare const BROWSER_IDLE_MS_DEFAULT: number;
export declare const BROWSER_READY_MS_DEFAULT = 20000;
/** Memory counted per sidecar for the capacity rule (a Chromium uses roughly 300 to 700 MB). */
export declare const SIDECAR_MB = 1024;
export declare function createBrowserSidecars(d: {
    port: SidecarPort;
    clock: Clock;
    max?: number;
    idleMs?: number;
    readyMs?: number;
    /** An open live view, the owner holding control or a help request: the sidecar is in use even without a turn. */
    busy?: (agentId: string) => boolean;
    /** A start that left the browser off (fixed words; notice and audit, as #106); undefined after a clean start. */
    onOff?: (agentId: string, off: BrowserOff | undefined) => void;
    /** No room: told once per agent until its next successful start. */
    onNoCapacity?: (agentId: string) => void;
    onStatus?: (agentId: string) => void;
}): BrowserSidecars;
