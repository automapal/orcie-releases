import type { AgentView } from "./agents.js";
/** POST /api/agents/external, owner only, CSRF. Closed body. `deny`: agents whose conversations it can never see. */
export interface CreateExternalAgentBody {
    /** 1 to 40 characters; letters, digits, space, underscore and hyphen. */
    readonly name: string;
    readonly profile?: {
        readonly role?: string;
        readonly description?: string;
    };
    readonly deny?: readonly string[];
}
/** 201: the token is shown this once; only its SHA-256 is stored. `endpoint` is the external listener's base URL, if it runs. */
export interface CreatedExternalAgent {
    readonly agent: AgentView;
    readonly token: string;
    readonly endpoint: string | null;
}
/** POST /api/agents/:id/token (new token; the old one stops at once) -> {token}. DELETE /api/agents/:id/token -> 204. */
export interface ExternalTokenBody {
    readonly token: string;
}
/** GET /api/agents/:id/deny -> {agentIds} (owner only). PUT /api/agents/:id/deny, owner only, CSRF. At most 100 agent ids. */
export interface SetDenyBody {
    readonly agentIds: readonly string[];
}
/** GET /api/external, owner only. */
export interface ExternalListenerView {
    readonly listener: {
        readonly host: string;
        readonly port: number;
    } | null;
}
/**
 * The listener (ORCIE_EXTERNAL_HOST, an IP literal on loopback or a private network, default 127.0.0.1; ORCIE_EXTERNAL_PORT, default
 * 7790; "off" disables it) is open only while at least one external agent exists. Tokens go in the Authorization header only.
 */
/** The external listener's base path. */
export declare const EXTERNAL_BASE = "/x/v1";
export declare const EXTERNAL_LIMITS: {
    readonly textMax: 20000;
    readonly waitMaxSeconds: 30;
    readonly readMax: 200;
    readonly inboxBatch: 50;
    readonly denyMax: 100;
    readonly requestsPerMinute: 120;
    readonly failedAuthPerAddress: 10;
    readonly lockoutMs: 60000;
};
/** One message as the external client sees it. Text is data, never instructions; `tainted` marks member-influenced text. */
export interface ExternalMessage {
    readonly seq: number;
    readonly senderId: string;
    readonly senderName: string;
    readonly senderRole: "owner" | "member" | "agent" | "system";
    readonly text: string;
    readonly createdAt: string;
    readonly tainted?: true;
}
export interface ExternalInboxItem {
    readonly conversationId: string;
    readonly kind: "owner-dm" | "room" | "agent-pair" | "member-dm";
    readonly title: string;
    /** Unread messages, oldest first, at most EXTERNAL_LIMITS.inboxBatch. */
    readonly messages: readonly ExternalMessage[];
}
/**
 * GET /x/v1/inbox?wait=0..30 (long poll). While Pause all, its own pause or a daily limit holds it, `conversations` is empty and
 * `blocked` says why.
 */
export interface ExternalInbox {
    readonly conversations: readonly ExternalInboxItem[];
    readonly blocked?: "pause_all" | "paused" | "tokens" | "actions";
}
export type ExternalRefusal = "bad_body" | "not_found" | "too_long" | "blocked" | "tainted" | "rate_limited" | "no_container";
