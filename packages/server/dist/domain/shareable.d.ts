export interface ShareableAgent {
    readonly name: string;
    readonly noSharedRooms?: boolean;
}
export type ShareCheck = {
    readonly ok: true;
} | {
    readonly ok: false;
    readonly code: "agent_not_shareable";
    readonly agent: string;
};
/** May these agents of ours be in a shared room? The first one set to "Don't add to shared rooms" answers no, by name. */
export declare function agentShareable(agentIds: readonly string[], agent: (id: string) => ShareableAgent | undefined): ShareCheck;
