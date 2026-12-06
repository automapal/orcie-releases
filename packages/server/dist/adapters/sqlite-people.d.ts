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
    setState(id: string, state: PersonState): void;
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
    close(): void;
}
export declare const OWNER_ID = "owner";
export declare function openSqlitePeople(dataDir: string, workspaceId: string, now: Date): PeopleStore;
