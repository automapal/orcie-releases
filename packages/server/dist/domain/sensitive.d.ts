export declare const UNUSUAL_WINDOW_MS: number;
export type SensitiveAction = "room_granted" | "can_send_granted" | "person_approved" | "invite_created" | "pairing_approved" | "vault_used" | "room_shared" | "peer_added" | "room_trusted" | "name_claimed";
export declare const SENSITIVE_ACTIONS: readonly SensitiveAction[];
/** "<browser> on <system>" from a User-Agent, for the owner's notice. Only fixed words come out: nothing from the header is echoed. */
export declare function deviceLabel(ua: string | undefined): string;
/** The session the action comes from: made within the window, on a device with no earlier session. */
export declare function unusualDevice(s: {
    created: number;
    deviceNew?: boolean;
}, now: number): boolean;
export interface AccessState {
    readonly state: string;
    readonly canSend: boolean;
    readonly rooms: readonly string[];
}
/**
 * What a change to one person's access opens up, for the notice: each room they can now see, posting when it is newly allowed
 * (once per visible room), and approval itself when they go from pending, denied or disabled to approved while holding rooms.
 * Taking access away opens nothing and returns [].
 */
export declare function widensAccess(before: AccessState, after: AccessState): Array<{
    action: "room_granted" | "can_send_granted" | "person_approved";
    room?: string;
}>;
export declare const NOTICE_NAME_MAX = 80;
/** A user-supplied name (room, person) as a notice shows it: plain, one line, at most NOTICE_NAME_MAX characters. */
export declare function noticeName(v: string): string;
