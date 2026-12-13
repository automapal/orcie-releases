import { type NoticeCode } from "@orcie/contract";
/**
 * Who reads a stream. The owner sees everything; a member sees only the conversations granted to them and the agents
 * they share one with (spec 01, web-ui design §8 and §9). Members arrive with L2; the filter is in place before them.
 */
export type Viewer = {
    readonly role: "owner"; /** D115: another owner's direct message is not this owner's to see. */
    hides?(conversationId: string): boolean; /** D115: an owner line shows the owner's current name, looked up from senderId. */
    named?(m: {
        senderId: string;
        senderRole: string;
        senderName: string;
    }): string;
} | {
    readonly role: "member";
    named?(m: {
        senderId: string;
        senderRole: string;
        senderName: string;
    }): string;
    canSeeConversation(conversationId: string): boolean;
    /** True when the agent is in a conversation this member can see. */
    sharesAgent(agentId: string): boolean;
};
export declare const OWNER_VIEWER: Viewer;
/**
 * A message as this viewer may see it: `tainted` is for the owner only (MessageView, spec 04 section 5), and an owner-only
 * notice code becomes `agent-unavailable` (events.ts, noticeVisibleToMembers), and a notice's agent id is dropped.
 */
export declare function messageForViewer<M extends {
    readonly senderName?: string;
    readonly tainted?: boolean;
    readonly noticeCode?: NoticeCode;
    readonly noticeAgentId?: string;
}>(viewer: Viewer, m: M): M;
/** The event as written to this viewer's stream, or undefined when canSend refuses it. */
export declare function eventForViewer(viewer: Viewer, event: Record<string, unknown>): Record<string, unknown> | undefined;
/**
 * The one decision, used on the live path and on replay alike: may this event go to this viewer? Default deny for members:
 * a type this function does not know is not sent to them.
 */
export declare function canSend(viewer: Viewer, event: Record<string, unknown>): boolean;
