/**
 * Who reads a stream. The owner sees everything; a member sees only the conversations granted to them and the agents
 * they share one with (spec 01, web-ui design §8 and §9). Members arrive with L2; the filter is in place before them.
 */
export type Viewer = {
    readonly role: "owner";
} | {
    readonly role: "member";
    canSeeConversation(conversationId: string): boolean;
    /** True when the agent is in a conversation this member can see. */
    sharesAgent(agentId: string): boolean;
};
export declare const OWNER_VIEWER: Viewer;
/**
 * The one decision, used on the live path and on replay alike: may this event go to this viewer? Default deny for members:
 * a type this function does not know is not sent to them.
 */
export declare function canSend(viewer: Viewer, event: Record<string, unknown>): boolean;
