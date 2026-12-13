import type { AgentContainers } from "./agent-containers.js";
export interface StartTracking {
    readonly containers: AgentContainers;
    /** Agent ids whose last start or restart failed, oldest first. */
    failed(): string[];
}
export declare function trackStarts(inner: AgentContainers): StartTracking;
