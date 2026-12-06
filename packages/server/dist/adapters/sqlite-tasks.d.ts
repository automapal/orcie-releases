import { type TaskSource, type TaskState, type TaskView } from "@orcie/contract";
export interface TaskStore {
    /** `source` and `held` come from the server, never from a body. "limit" when the agent already has too many open tasks. */
    add(t: {
        agentId: string;
        source: TaskSource;
        title: string;
        text: string;
        dueAt: Date;
        held: boolean;
    }, now: Date): TaskView | "limit";
    get(id: string): TaskView | undefined;
    list(q: {
        agentId?: string | undefined;
        state?: TaskState | undefined;
    }): TaskView[];
    /** Atomically takes the agent's oldest queued, due, not-held, not-cancelled task: running, attempts + 1. */
    take(agentId: string, now: Date): TaskView | undefined;
    /** Only the task's own agent, only while running. A failure re-queues until the third attempt, then blocks. */
    finish(agentId: string, id: string, f: {
        ok: boolean;
        result: string;
        evidence?: string | undefined;
    }, now: Date): {
        task: TaskView;
        blocked: boolean;
    } | "not_yours" | "not_running";
    cancel(id: string, now: Date): TaskView | undefined;
    approve(id: string, now: Date): TaskView | undefined;
    retry(id: string, now: Date): TaskView | undefined;
    close(): void;
}
export declare function openSqliteTasks(dataDir: string, workspaceId: string): TaskStore;
