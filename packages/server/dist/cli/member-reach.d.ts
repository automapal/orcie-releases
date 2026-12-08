export interface MemberReach {
    /** Rooms where at least one member who can send now reaches an agent they were not granted. */
    readonly rooms: number;
    /** Members who can send and now reach at least one agent they were not granted. */
    readonly members: number;
}
/** Undefined when there is no database yet (or it can't be read as one). */
export declare function memberReach(dataDir: string, workspaceId: string): MemberReach | undefined;
/** The doctor line. */
export declare function memberReachLine(r: MemberReach): {
    name: string;
    level: "ok" | "warn";
    detail: string;
    fix?: string;
};
