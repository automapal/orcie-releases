export type PersonState = "pending" | "approved" | "disabled";
export interface Person {
    id: string;
    displayName: string;
    email: string;
    state: PersonState;
    role: "owner" | "member" | "viewer";
    googleSub: string | null;
    createdAt: string;
    lastSeenAt: string | null;
    /** L2.3: the owner's per-person "can send" grant. Default off. Meaningless for the owner and for viewers. */
    canSend: boolean;
    /** D78: when the owner last approved them (members only); a member without two-step 14 days later goes back to pending. */
    approvedAt: string | null;
}
/** L2.3: what a member may see. Rooms give access; an agent grant only lets them address that agent in a room they can see. */
export interface Grants {
    rooms: string[];
    agents: string[];
}
export interface PeopleStore {
    get(id: string): Person | undefined;
    bySub(sub: string): Person | undefined;
    list(): Person[];
    /** A new person, pending, as a member. */
    create(p: {
        displayName: string;
        email: string;
        googleSub: string | null;
    }, at: Date): Person;
    /** Approving also records `approvedAt` and clears `requested_at`, so a person approved through the public flow is never swept as a request. */
    setState(id: string, state: PersonState, at: Date): void;
    /** Binds (or with null, removes) the Google account of a person. */
    setSub(id: string, sub: string | null, email?: string): void;
    seen(id: string, at: Date): void;
    grants(id: string): Grants;
    /** Replaces the member's grants, can-send and role (member or viewer) in one transaction. Never touches the owner record. */
    setAccess(id: string, a: {
        role: "member" | "viewer";
        canSend: boolean;
        rooms: readonly string[];
        agents: readonly string[];
    }): boolean;
    /**
     * L2.4: counts one member post against the person's durable limits (rows survive a restart). Returns undefined when the post is
     * allowed and recorded, or the seconds to wait when a limit is used up; a refused post is not recorded.
     */
    /** L2.4 budget: turns and tokens a person has used on this UTC day. */
    dayUsage(id: string, day: string): {
        turns: number;
        tokens: number;
    };
    addUsage(id: string, day: string, turns: number, tokens: number): void;
    takePost(id: string, at: Date, limits: ReadonlyArray<{
        max: number;
        windowMs: number;
    }>): number | undefined;
    /**
     * D88a: takes `n` agent turns for a member's message in a room, all or nothing. True when the turns fit under `max` in the window
     * and are recorded; false when they don't, and then nothing is recorded (a refused message is not counted). Rows survive a restart.
     */
    takeRoomTurns(id: string, roomId: string, n: number, at: Date, max: number, windowMs: number): boolean;
    /** D88a: the member's agent turns in the room within the window. */
    roomTurns(id: string, roomId: string, at: Date, windowMs: number): number;
    /** D78 part (b): the pending requests. A denial blocks the same person until `until`; the row stays so the waiting page can say so. */
    denial(id: string, now: Date): number | undefined;
    deny(id: string, until: Date): void;
    /** Marks a person as created by a public access request. Only such rows are ever swept. */
    markRequested(id: string, at: Date): void;
    clearDenial(id: string): void;
    /** Pending people who are not denied: the ones holding one of the owner's request slots. */
    pendingOpen(now: Date): Person[];
    /**
     * Deletes pending people older than `pendingMaxMs`, and denied ones whose denial ended, with their grants. Returns their ids so the
     * caller can end their sessions and close their two-step store. Never touches approved people or the owner.
     */
    sweepRequests(now: Date, pendingMaxMs: number): string[];
    /** Durable limit on first sign-ins that create a person, per client address: true when this one is allowed and recorded. */
    takeSignup(client: string, at: Date, max: number, windowMs: number): boolean;
    close(): void;
}
export declare const OWNER_ID = "owner";
export declare function openSqlitePeople(dataDir: string, workspaceId: string, now: Date): PeopleStore;
