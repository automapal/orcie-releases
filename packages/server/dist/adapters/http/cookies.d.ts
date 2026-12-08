export declare const sessionCookieName: (publicMode: boolean) => "__Host-sid" | "sid";
export declare const preSigninCookieName: (publicMode: boolean) => "__Host-orcie_pre" | "orcie_pre";
/** The session cookie: never sent cross-site. */
export declare function sessionCookieAttrs(o: {
    publicMode: boolean;
    maxAgeSec: number;
}): string;
/**
 * The pre-sign-in cookie that ties a Google callback to the browser that started it. SameSite=Lax, because the callback is a
 * top-level navigation back from Google, which a Strict cookie would not survive. Short-lived and single use.
 */
export declare function preSigninCookie(o: {
    publicMode: boolean;
    value: string;
    maxAgeSec: number;
}): string;
export declare function readCookie(header: string | undefined, name: string): string | undefined;
/**
 * D94: the device id, so a sign-in from a device that never signed in before can be told apart (never an IP address).
 * Long-lived and HttpOnly; SameSite=Lax so it comes along on the top-level return from Google, where the sign-in is made.
 */
export declare const deviceCookieName: (publicMode: boolean) => "__Host-orcie_dev" | "orcie_dev";
export declare const DEVICE_COOKIE_MAX_AGE_S: number;
export declare function deviceCookie(o: {
    publicMode: boolean;
    value: string;
}): string;
