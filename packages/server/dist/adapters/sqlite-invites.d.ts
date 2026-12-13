import type { InviteStatus } from "@orcie/contract";
export declare const INVITE_TTL_MS: number;
export interface InviteGrants {
    role: "member" | "viewer" | "owner";
    canSend: boolean;
    rooms: readonly string[];
    agents: readonly string[];
}
export declare const hashInviteToken: (t: string) => string;
export interface InviteRow {
    id: string;
    email: string;
    status: InviteStatus;
    createdAt: string;
    expiresAt: string;
    grants: InviteGrants;
}
export interface InviteStore {
    /** Undefined when an open invite for this email already exists. */
    create(email: string, grants: InviteGrants, now: Date): (InviteRow & {
        token: string;
    }) | undefined;
    list(now: Date): InviteRow[];
    /** A used invite is kept: its row records which Google account took it, and deleting it would not take the access away. */
    delete(id: string): "deleted" | "used" | "missing";
    /**
     * Replaces the grants of an open invite as a whole; email, id and expiry stay. One guarded statement, the same guard as `consume`
     * (unused and unexpired), so an edit racing a first sign-in either lands before the sign-in takes the invite or is refused.
     */
    update(id: string, grants: InviteGrants, now: Date): "updated" | "used" | "expired" | "missing";
    /**
     * The first sign-in of a verified email: returns the grants once and marks the invite used, bound to `sub`. Undefined when the
     * email has no open invite (none, used, expired or deleted). The email match is case-insensitive.
     */
    consume(verifiedEmail: string, sub: string, now: Date): InviteGrants | undefined;
    /** D109: whether the invite's own join link (its token) can still be used. Takes nothing. */
    tokenUsable(tokenHash: string, now: Date): boolean;
    /** D109: uses the invite by its token with the email it was made for (case-insensitive); the grants, or undefined (unknown, used, expired, another email). One guarded statement. */
    consumeToken(tokenHash: string, email: string, now: Date): InviteGrants | undefined;
    close(): void;
}
export declare const normalizeEmail: (e: string) => string;
export declare function openSqliteInvites(dataDir: string, workspaceId: string): InviteStore;
