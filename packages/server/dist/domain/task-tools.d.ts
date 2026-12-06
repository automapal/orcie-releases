import type { AuditLog, Clock, ToolContext } from "../ports.js";
import type { TaskStore } from "../adapters/sqlite-tasks.js";
export interface TaskTools {
    call(ctx: ToolContext, name: string, args: unknown): string;
}
export interface TaskToolDeps {
    readonly tasks: TaskStore;
    readonly clock: Clock;
    readonly audit: AuditLog;
    /** "off" refuses every task tool. */
    readonly autonomy: (agentId: string) => "off" | "supervised" | "autonomous";
    /** Why the agent may not start work now (paused, over budget), or undefined. */
    readonly blocked: (agentId: string) => string | undefined;
    /** A system note into the owner's DM with the agent. */
    readonly noteOwner: (agentId: string, text: string) => void;
}
export declare function createTaskTools(d: TaskToolDeps): TaskTools;
