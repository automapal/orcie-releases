import type { Clock, MemoryStore, ReminderStore, Store, ToolContext, ToolHandler } from "../ports.js";
import type { VaultTools } from "./vault-tools.js";
import type { FileTools } from "./file-tools.js";
import type { TaskTools } from "./task-tools.js";
/** Tools refused during a tainted turn (spec 04.5): they read or write the owner's private memory and conversations. */
/** D116: the only tools a member's own DM turn has; the memory store keeps each to that member, so the taint gate lets them run. */
export declare const MEMBER_DM_TOOLS: ReadonlySet<string>;
export declare const GATED: ReadonlySet<string>;
/** B4: asks the owner to take over the agent's browser and waits for the hand-back; see server.ts. */
export type BrowserHelp = (ctx: ToolContext, reason: string) => Promise<string>;
/** When a reminder is due: exactly one of `in` ("20m", "2h", "1d") or `at` (ISO UTC), 1 minute to 14 days ahead. */
export declare function reminderDue(a: Record<string, unknown>, now: Date): Date;
/** Requests for input and approvals (spec 05.2, G1): ask_owner, check_request, use_approval. Only use_approval is gated by taint (GATED). */
export interface RequestTools {
    call(ctx: ToolContext, name: "ask_owner" | "check_request" | "use_approval", args: unknown): string;
}
/** HR's tools (spec 02.3): the platform decides who may use them; see domain/hiring.ts. */
export interface HiringTools {
    call(ctx: ToolContext, name: "hire_agent" | "create_room" | "propose_plan", args: unknown): string | Promise<string>;
}
/**
 * send_message {to}: the caller's own agent-pair chat with the named agent, created on first use. Names match case-insensitively,
 * laid-off agents and agents of `excludedProvider` (external agents, reached through their own API) are not found.
 */
export declare function agentPairResolver(store: Pick<Store, "agents" | "ensurePair">, excludedProvider: string): (agentId: string, toName: string) => string | "self" | undefined;
/**
 * Executes the agent's tool calls (D29 allowlist, default deny). The caller is fixed by the running turn, never by an argument,
 * so an agent can only reach its own notes and its own conversations. Unknown tools and extra arguments are refused.
 */
export declare function createToolHandlers(memory: MemoryStore, clock: Clock, send?: (agentId: string, conversationId: string, text: string, tainted: boolean) => boolean, hiring?: HiringTools, reminders?: ReminderStore, browserHelp?: BrowserHelp, requests?: RequestTools, vault?: VaultTools, pair?: (agentId: string, toName: string) => string | "self" | undefined, files?: FileTools, stillWorking?: (agentId: string, minutes: number, conversationId?: string) => void, taskTools?: TaskTools): (ctx: ToolContext) => ToolHandler;
