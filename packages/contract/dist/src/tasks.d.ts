export type TaskSource = "schedule" | "ci" | "pr" | "reminder" | "user" | "agent";
export type TaskState = "queued" | "running" | "done" | "failed" | "blocked";
export declare const TASK_LIMITS: {
    readonly title: 120;
    readonly text: 4000;
    readonly result: 4000;
    readonly evidence: 2000;
    readonly maxAttempts: 3;
    readonly queuedPerAgent: 50;
};
/** A task as the owner sees it. The server sets source, state, attempts and agent; text is data and changes nothing the platform allows. */
export interface TaskView {
    readonly id: string;
    readonly agentId: string;
    readonly source: TaskSource;
    readonly state: TaskState;
    readonly attempts: number;
    readonly dueAt: string;
    readonly title: string;
    readonly text: string;
    readonly result?: string;
    readonly evidence?: string;
    /** Created while the agent handled a member's (or other untrusted) input: blocked until the owner approves; retry never clears it. */
    readonly held: boolean;
    readonly cancelled: boolean;
    readonly createdAt: string;
    readonly updatedAt: string;
}
