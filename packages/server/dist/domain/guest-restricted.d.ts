export declare const GUEST_ROOM_NOTICE: (agent: string) => string;
export declare const GUEST_OWNER_NOTICE: (agent: string, room: string) => string;
export interface GuestRestrictedDeps {
    /** The mirror for a conversation, or undefined if it isn't one. */
    mirror(conversationId: string): {
        roomName: string;
    } | undefined;
    agentName(agentId: string): string | undefined;
    /** A stored system message in a conversation (never forwarded to the host). */
    say(conversationId: string, text: string): void;
    /** A stored system message in the owner's DM with the agent. */
    tellOwner(agentId: string, text: string): void;
}
export declare function guestRestricted(d: GuestRestrictedDeps): (conversationId: string, agentId: string) => {
    tools: readonly string[];
    tainted: true;
    refused: () => void;
} | undefined;
