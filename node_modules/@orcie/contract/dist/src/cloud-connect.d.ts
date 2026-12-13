export declare const CONNECT_ERROR_CODES: readonly ["request_expired", "refused", "name_taken", "token_stale", "token_invalid", "email_unverified", "owner_linked_elsewhere", "google_account_is_member", "google_account_disabled"];
export type ConnectErrorCode = (typeof CONNECT_ERROR_CODES)[number];
export declare function connectErrorText(code: string | undefined): string;
