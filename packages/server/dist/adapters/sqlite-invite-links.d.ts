import type { InviteGrants } from "./sqlite-invites.js";
export declare const LINK_USES_MAX = 25;
export declare const LINK_DAYS_MAX = 30;
export declare const LINK_DAYS_DEFAULT = 7;
/** How long an ended link stays in the list. */
export declare const LINK_KEEP_MS: number;
export interface LinkRow {
    id: string;
    uses: number;
    used: number;
    createdAt: string;
    expiresAt: string;
    letInWithoutAsking: boolean;
    state: "active" | "used_up" | "expired" | "revoked";
    grants: InviteGrants;
}
export interface LinkTaken {
    id: string;
    uses: number;
    letInWithoutAsking: boolean;
    grants: InviteGrants;
}
export declare const hashToken: (token: string) => string;
/** What a token looks like (43 base64url characters); anything else is unknown without touching the database. */
export declare const TOKEN_SHAPE: RegExp;
export interface InviteLinkStore {
    /** The token comes back once, here, and is stored only as a hash. */
    create(o: {
        uses: number;
        days: number;
        letInWithoutAsking: boolean;
        grants: InviteGrants;
    }, now: Date): {
        row: LinkRow;
        token: string;
    };
    list(now: Date): LinkRow[];
    /** Whether the token names a link that can still be used (open, with uses left). Takes nothing. */
    usable(tokenHash: string, now: Date): boolean;
    /** Takes one use, atomically; undefined for an unknown, used-up, expired or revoked link. */
    take(tokenHash: string, now: Date): LinkTaken | undefined;
    /** Gives a taken use back (the person could not be created after all). */
    giveBack(id: string): void;
    revoke(id: string, now: Date): boolean;
    close(): void;
}
export declare function openSqliteInviteLinks(dataDir: string, workspaceId: string): InviteLinkStore;
