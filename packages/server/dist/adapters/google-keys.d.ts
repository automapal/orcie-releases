import { type IdTokenCheck } from "../domain/google-idtoken.js";
export declare const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
export declare const JWKS_MIN_REFRESH_MS = 60000;
export interface GoogleKeys {
    /** Checks a token, refreshing the key set first when it names a `kid` not held (at most once a minute). */
    check(token: string, o: {
        clientId: string;
        nonce: string;
        nowS: number;
    }): Promise<IdTokenCheck>;
    /** How many fetches have been made (tests). */
    fetches(): number;
}
export declare function openGoogleKeys(o?: {
    fetch?: typeof fetch;
    nowMs?: () => number;
}): GoogleKeys;
