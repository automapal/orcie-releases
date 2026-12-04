import type { ReminderView } from "@orcie/contract";
import type { AuditLog, Clock, DeliveryStore, MemoryStore, ProviderRegistry, ReminderStore, SessionStore, Store, ToolContext, ToolHandler } from "../ports.js";
import type { AgentContainers } from "./agent-containers.js";
import { type ToolLimits } from "./tool-gate.js";
/** Consecutive agent messages without a person before automatic fan-out pauses (spec 01.5). */
export declare const LOOP_LIMITS: {
    readonly room: 12;
    readonly "agent-pair": 10;
    readonly "owner-dm": 25;
};
export interface RouterDeps {
    store: Store;
    delivery: DeliveryStore;
    memory: MemoryStore;
    sessions: SessionStore;
    providers: ProviderRegistry;
    clock: Clock;
    containers?: AgentContainers | undefined;
    /** Builds the tool handler for one turn; its caller (agent and conversation) is fixed by the turn. */
    toolsFor?: ((ctx: ToolContext) => ToolHandler) | undefined;
    audit: AuditLog;
    /** Reminders and promises (U7): open promises go in the memory block; due reminders are delivered by `remind`. */
    reminders?: ReminderStore | undefined;
    toolLimits?: Partial<ToolLimits>;
    onError?: (e: unknown) => void;
}
export interface Router {
    /** Call for every stored message: decides who is woken, applies the loop guard. */
    onMessage(conversationId: string, m: {
        senderId: string;
        senderRole: "owner" | "member" | "agent" | "system";
        text: string;
    }): void;
    /** An agent posts into a conversation it takes part in (the send tool). */
    post(agentId: string, conversationId: string, text: string, tainted?: boolean): boolean;
    idle(): Promise<void>;
    /**
     * Stop (spec 01.9): cancels the agent's running turns and clears its queued ones. Nothing from a cancelled turn is posted, and its
     * messages stay unseen, so the next turn gets them again. Returns whether anything was running.
     */
    stop(agentId: string): boolean;
    /** "working" while any turn of the agent runs, else "idle" (web-ui design §8.2). */
    status(agentId: string): "idle" | "working";
    /** The conversations where the agent has a turn running now, sorted; [] when idle. */
    workingIn(agentId: string): string[];
    /**
     * A reminder is due (spec 03.4): a system line goes into the agent's DM and the agent is woken there with the note. A reminder of
     * a retired or unknown agent is cancelled instead.
     */
    remind(r: ReminderView): void;
}
export declare function createRouter(d: RouterDeps): Router;
