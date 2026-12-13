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
    /** D109: the person with this email (case-insensitive), if any. Emails of password members are unique among people. */
    byEmail(email: string): Person | undefined;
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
    /** `name` (D115) replaces the placeholder name "Owner" only: every owner has a name of their own. */
    setSub(id: string, sub: string | null, email?: string, name?: string): void;
    seen(id: string, at: Date): void;
    grants(id: string): Grants;
    /** Replaces the member's grants, can-send and role (member or viewer) in one transaction. Never touches the owner record. */
    /** D115: makes an approved-or-new person a co-owner (role owner, approved). Never the first owner's row. */
    makeOwner(id: string): boolean;
    /** D115: a co-owner back to a member with no grants. Never the first owner. */
    demoteOwner(id: string): boolean;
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
    takePost(id: string, at: Date, limits: ReadonlyArray<{
        max: number;
        windowMs: number;
    }>): number | undefined;
    /** D116: the member's daily limit of agent turns in their DMs (counted across them): the owner's setting, or 50. */
    dmCap(id: string): number;
    setDmCap(id: string, perDay: number | null): void;
    /** D116: counts one turn for `day` ("YYYY-MM-DD", the server's local day). `ok` while under the cap; past it, nothing is counted and `notify` is true once for that day. */
    takeDmTurn(id: string, day: string): {
        ok: boolean;
        notify: boolean;
    };
    /** D78 part (b): the pending requests. A denial blocks the same person until `until`; the row stays so the waiting page can say so. */
    denial(id: string, now: Date): number | undefined;
    deny(id: string, until: Date): void;
    /** Marks a person as created by a public access request. Only such rows are ever swept. */
    markRequested(id: string, at: Date): void;
    clearDenial(id: string): void;
    /**
     * D110: binds the owner to Google account `sub` in one transaction. Another person holding it refuses (a member, or a blocked
     * person), except a pending or denied request: the owner's own earlier visit, removed first (`tookOver` names it). A refusal
     * or a failure rolls back the whole step: no request removed without the bind, no bind while anyone else holds `sub`.
     */
    bindOwner(sub: string, email: string): {
        ok: true;
        tookOver?: string;
    } | {
        ok: false;
        code: "google_account_is_member" | "google_account_disabled";
    };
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
