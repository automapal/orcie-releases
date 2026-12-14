import { type ReminderView } from "@orcie/contract";
import type { VaultEgress } from "./vault-egress.js";
import type { UsageCounter } from "./usage.js";
import type { ActivityLog, AuditLog, Clock, ControlStore, DeliveryStore, MemoryStore, ProviderRegistry, ReminderStore, SessionStore, Store, ToolContext, ToolHandler, TurnLog } from "../ports.js";
import type { AgentContainers } from "./agent-containers.js";
import { type Review } from "./review.js";
import { type ToolLimits } from "./tool-gate.js";
import { type RosterEntry } from "./turns.js";
import { type RedactSecret } from "./redact.js";
/** The provider id of external agents (spec 07.5): no container and no provider; a remote client drives them. */
export declare const EXTERNAL_PROVIDER = "external";
/** Consecutive agent messages without a person before automatic fan-out pauses (spec 01.5). */
/** Idle wake (QA rules): at most this many wakes in a row without an owner message, and this many a day per agent. */
export declare const WAKE_LIMITS: {
    readonly inARow: 3;
    readonly perDay: 48;
    readonly quietMs: number;
};
export declare const LOOP_LIMITS: {
    readonly room: 12;
    readonly "agent-pair": 10;
    readonly "owner-dm": 25;
    readonly "member-dm": 25;
};
export interface RouterDeps {
    /** D91 clear rule (domain/review.ts). Absent: built from `delivery.review` with no mirrors and no peer labels. */
    readonly review?: Review;
    /** D66: the code-host credential for git in this turn's container (domain/code-host.ts); absent, none is ever given. */
    readonly codeHost?: (ctx: ToolContext, host: string) => {
        readonly username: string;
        readonly password: string;
    } | undefined;
    /** L2.4: the people who can read a conversation (the owner and every approved member or viewer granted its room), for the roster block. */
    readonly roster?: (conversationId: string) => readonly RosterEntry[];
    /** D37: the egress rules after a vault get, asked before every tool call. Absent: no vault, nothing to decide. */
    egress?: VaultEgress | undefined;
    store: Store;
    delivery: DeliveryStore;
    memory: MemoryStore;
    sessions: SessionStore;
    providers: ProviderRegistry;
    clock: Clock;
    /** D63: a stored image's bytes as base64 (at most `max` bytes), or undefined. */
    imageData?: ((fileId: string, max: number) => Promise<string | undefined>) | undefined;
    containers?: AgentContainers | undefined;
    /** Builds the tool handler for one turn; its caller (agent and conversation) is fixed by the turn. */
    toolsFor?: ((ctx: ToolContext) => ToolHandler) | undefined;
    /**
     * C3/C4: a conversation whose turns run restricted (peer DMs, a guest's turns). Undefined for every ordinary conversation. A
     * restricted turn gets a fresh provider session that is never saved, a fixed minimal wake note (no roster, no memory block, no
     * images, no web, no browser), and only the platform tools named here; the provider is told `restricted` and refuses (never
     * falls back to a normal turn) when its image can't switch its own tools off. `refused` is called once for that refusal, and
     * the batch is then treated as handled, so it is not retried. `tainted`: the turn is tainted whatever was delivered (a guest's
     * turns), so what it posts is stored tainted.
     */
    /**
     * C4 guest mirror: a conversation whose turns are started only by the other Orcie (`wakeIn`, from a room.msg's `wake`). A message
     * stored there, including our own agents' replies, wakes nobody here, so two guest agents can't start a local chain.
     */
    wakesFromPeerOnly?: ((conversationId: string) => boolean) | undefined;
    /**
     * D114: agents that only the owner's own messages wake (host agents on the Mac). Members', peers' and other agents' posts never
     * start their turn; their own reminders and wakes still do (those don't come through onMessage).
     */
    ownerWakesOnly?: ((agentId: string) => boolean) | undefined;
    /** D111: the names this Orcie goes by (org label, cloud name), so `@name@<one of them>` is a local agent. */
    selfOrgs?: (() => readonly string[]) | undefined;
    /** D111: the other Orcies' agents in a room (name and that Orcie's label), so a post naming one of them names someone. */
    remoteAgents?: ((conversationId: string) => readonly {
        name: string;
        org: string;
    }[]) | undefined;
    /** C4 guest mirror: a turn there starts and ends (the room link lets one host wake allow only the answers of the turn it started). */
    turnStarted?: ((agentId: string, conversationId: string) => void) | undefined;
    turnEnded?: ((agentId: string, conversationId: string) => void) | undefined;
    restricted?: ((conversationId: string, agentId: string) => {
        readonly tools: readonly string[];
        readonly tainted?: boolean; /** D116: a member's own DM turn: it gets the memory block and its own notes, nothing else of an ordinary turn. */
        readonly member?: boolean;
        readonly refused?: (reason: string) => void;
    } | undefined) | undefined;
    audit: AuditLog;
    /** Reminders and promises (U7): open promises go in the memory block; due reminders are delivered by `remind`. */
    reminders?: ReminderStore | undefined;
    /** Pause all (U8): while paused no turn starts and nothing is posted; messages stay unseen until resume. */
    control?: ControlStore | undefined;
    /** D120: who used which agent (counts only), bumped at the end of each turn beside `control.addUsage`. */
    usage?: UsageCounter | undefined;
    /** The stored activity feed (U11); every live activity item and its end are also written here. */
    activity?: ActivityLog | undefined;
    /** Turns in flight (G4): a turn a restart interrupted is retried at most twice, told it is a retry (02.7, 09.4). */
    turns?: TurnLog | undefined;
    toolLimits?: Partial<ToolLimits>;
    onError?: (e: unknown) => void;
    /** True when the text holds a live external-agent token (QA on 13edcd8): such a post is refused, whoever the agent is. */
    containsLiveToken?: ((text: string) => boolean) | undefined;
    /** Whether agents may use their browser (B2, browser-flag.ts); off unless given, so a stored `browser: true` alone gives nothing. */
    browserAvailable?: boolean | undefined;
    /**
     * D62: the agent's browser sidecar for one turn, started if needed (per turn, not with the agent). `ok: false`: the turn runs
     * without browser tools (no room, a failed start, wrong profile) and the agent still answers. `release` is called once the
     * turn ends, however it ends. Starting the sidecar never taints the turn.
     */
    browserLease?: ((agentId: string) => Promise<{
        ok: boolean;
        release: () => void;
    }>) | undefined;
    /**
     * D100: whether the agent's provider can have a browser at all (only Claude: the browser's vault guard is Claude Code hooks).
     * False: no browser note and no lease; the agent is told instead that its browser is off on this provider. Absent: true.
     */
    browserForProvider?: ((agentId: string) => boolean) | undefined;
    /** D102: relaxed mode is on (the owner's switch); read when each turn starts. Absent: off. */
    relaxed?: ((conversationId: string, agentId: string) => boolean) | undefined;
    /** P0: true while the agent's AI provider isn't signed in (the server keeps this current); shown as `provider_signed_out`. */
    providerSignedOut?: ((agentId: string) => boolean) | undefined;
    /** V 1b (07.3): the workspace's grantable secrets for this agent's turn; read once as each turn starts. None: nothing to redact. */
    redactionFor?: ((agentId: string) => readonly RedactSecret[]) | undefined;
}
export interface Router {
    /** What the router itself would restrict this conversation's turn with: the very hook it was given, so a test can prove the wiring. */
    restrictedFor(conversationId: string, agentId: string): ReturnType<NonNullable<RouterDeps["restricted"]>>;
    /**
     * Start-up (G4, 02.7, 09.4): finds the turns the last process left in flight. Each is retried through the normal scheduler
     * (pause and limits still apply), at most twice; a turn interrupted on its third attempt is given up with a notice.
     */
    recover(): void;
    /** Call for every stored message: decides who is woken, applies the loop guard. */
    onMessage(conversationId: string, m: {
        senderId: string;
        senderRole: "owner" | "member" | "agent" | "system";
        text: string;
        addressable?: readonly string[];
        parentSeq?: number;
        qualifiedOnly?: ReadonlySet<string>;
    }): void;
    /** An agent posts into a conversation it takes part in (the send tool). */
    /** D63: `attachmentIds` are files the agent shared (share_file), stored for this conversation and not yet attached. */
    post(agentId: string, conversationId: string, text: string, tainted?: boolean, attachmentIds?: readonly string[]): boolean;
    idle(): Promise<void>;
    /**
     * Stop (spec 01.9): cancels the agent's running turns and clears its queued ones. Nothing from a cancelled turn is posted, and its
     * messages stay unseen, so the next turn gets them again. Returns whether anything was running.
     */
    stop(agentId: string): boolean;
    /**
     * "working" while any turn of the agent runs (web-ui design §8.2); else `provider_signed_out` while its provider isn't signed
     * in, paused or not (lead's ruling: the page shows the pause first, from the pause state); else "idle".
     */
    status(agentId: string): "idle" | "working" | "provider_signed_out";
    /** Publishes the agent's current status, for a change the router doesn't see (provider sign-in, pause, resume). */
    publishStatus(agentId: string): void;
    /** The conversations where the agent has a turn running now, sorted; [] when idle. */
    workingIn(agentId: string): string[];
    /** True while any in-flight turn of the agent handles tainted input (D30: taint is agent-wide). */
    agentTainted(agentId: string): boolean;
    /**
     * A reminder is due (spec 03.4): a system line goes into the agent's DM and the agent is woken there with the note. A reminder of
     * a retired or unknown agent is cancelled instead.
     */
    remind(r: ReminderView): void;
    /** Pause all (U8): cancels every running and queued turn of every agent; returns how many turns were cancelled. */
    pauseAll(): number;
    /** After resume: every agent with unseen messages in a conversation it belongs to gets a turn there. */
    resumeAll(): void;
    /**
     * Lay-off in progress (QA review of 6a841b5): no turn of the agent starts and it posts nothing until `release`. Returns false if
     * the agent is already held, so a second lay-off of the same agent is refused.
     */
    hold(agentId: string): boolean;
    /**
     * D100 provider switch: from now no turn of the agent starts (its messages stay unseen; reminders and wakes wait), while the
     * turns already running finish and post as usual. Returns a promise that resolves once none is running, or undefined at once
     * (nothing changed) if the agent is already switching or held. `endSwitch` ends it.
     */
    beginSwitch(agentId: string): Promise<void> | undefined;
    /** Ends a switch: the agent gets one turn wherever it has unseen messages, on whatever provider it has now. */
    endSwitch(agentId: string): void;
    /** Ends a hold. The agent gets a turn wherever it has unseen messages (a rolled-back lay-off loses nothing). */
    release(agentId: string): void;
    /** Per-agent pause (spec 06.2): cancels the agent's running and queued turns; returns how many running turns were cancelled. */
    pauseAgent(agentId: string): number;
    /** Wakes the agent once in each conversation with unseen messages (resume, a raised limit, a new day). */
    wakeAgent(agentId: string): void;
    /**
     * C4 guest turns: the host named these agents in a room.msg. Each one that is a member of the conversation is woken there as asked;
     * the turn is whatever `restricted` makes it (a mirror's: no tools, tainted). Others are ignored.
     */
    wakeIn(conversationId: string, agentIds: readonly string[]): void;
    /** Wakes agents a limit stopped once the limit no longer applies (a new UTC day). Call on a timer. */
    tick(): void;
    /** Idle wake: the agent asked (still_working) to be woken in `minutes`; the caller has checked the turn is clean and in the owner DM. */
    stillWorking(agentId: string, minutes: number, conversationId?: string): void;
    /** External agents (spec 07.5): the remote client says it is working in a conversation, or stopped. */
    externalWorking(agentId: string, conversationId: string, on: boolean): void;
    /** What stops the agent now: its own pause, or a daily limit (every agent, D42). */
    blocked(agentId: string): "paused" | "tokens" | "actions" | undefined;
}
/**
 * A provider failure the owner can act on, in fixed words with only a checked model name taken from the error. Anything else
 * gives undefined and the generic notice: provider text can quote the agent's own text or a secret.
 */
export declare function failureReason(e: unknown): string | undefined;
/** The reply to post: the turn's last block that has anything in it, so a turn never posts empty because its last block was blank. */
export declare function lastBlock(blocks: readonly string[]): string;
export declare function createRouter(d: RouterDeps): Router;
/**
 * The server's line at the top of a retried turn (02.7: the agent is told it is a retry). What earlier attempts called is listed
 * by tool and summary, each quoted as data (neutralised like profile fields, one line, capped), so nothing an agent wrote can read
 * as server text.
 */
export declare function retryLine(attempt: number, earlier: ReadonlyArray<{
    tool: string;
    summary: string;
    ok: boolean | null;
}>): string;
