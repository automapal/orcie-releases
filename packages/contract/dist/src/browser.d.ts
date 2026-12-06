/** Who drives the browser now. */
export type BrowserHolder = "agent" | "owner";
export interface BrowserState {
    /** A page command in the last 60 s, the owner holding control, or a pending help request (spec 07.1). */
    readonly active: boolean;
    readonly holder: BrowserHolder;
    /** When control last changed hands. */
    readonly since: string;
    /** B4: the agent asked for help (request_browser_help) and is waiting; `helpReason` is its reason, untrusted text. */
    readonly helpPending: boolean;
    readonly helpReason?: string;
    /** The current page's host and title only (never the URL: a query string can hold a token). Untrusted text. */
    readonly host?: string;
    readonly title?: string;
    /** Increases each time the browser becomes active after being idle; the inline view attaches to one session. */
    readonly session: number;
}
export interface BrowserView extends BrowserState {
    readonly agentId: string;
    /** False while the sidecar is starting or stopped. */
    readonly running: boolean;
}
export interface BrowserReleaseBody {
    readonly note?: string;
}
export interface BrowserTypeBody {
    readonly text: string;
    readonly submit?: boolean;
}
export declare const BROWSER_LIMITS: {
    readonly noteMax: 1000;
    readonly typeMax: 10000;
    readonly helpReasonMax: 500;
    /** Screenshot fallback refresh. */
    readonly screenshotEveryMs: 3000;
    /** A session collapses to "browser session ended" after two quiet checks (never while the owner holds control). */
    readonly quietChecks: 2;
};
/** WebSocket close code when a newer live view of the same agent replaces this one. */
export declare const BROWSER_LIVE_REPLACED = 4001;
/** browser_busy: the sidecar is running but not answering; Restart and Take leave it alone (never replaced from there). */
export type BrowserRefusal = "browser_off" | "browser_down" | "browser_busy" | "not_holding" | "bad_body";
/**
 * The live view's RFB allow-lists (lead's ruling on #71, QA's list): the server's RfbClientFilter and the page's RfbInputGate
 * both import these, so the two never drift apart.
 *
 * Encodings the page may ask for in SetEncodings; every other number is dropped, including ones not seen yet. None of these
 * decoders draws through a data: URL (CSP img-src 'self'): Tight, TightPNG, JPEG and H.264 are out, and so is every JPEG
 * quality level. ZRLE stands in for Tight. Pseudo-encodings that would make noVNC send a message type not in RFB_CLIENT_TYPES
 * (fence, XVP, QEMU keys and LEDs, extended clipboard, extended mouse buttons) are out too.
 * - Raw 0, CopyRect 1, RRE 2, Hextile 5, Zlib 6, ZRLE 16;
 * - DesktopSize -223, LastRect -224, Cursor -239, DesktopName -307, ExtendedDesktopSize -308 (its SetDesktopSize, type 251, is
 *   never sent: the page never asks noVNC to resize the remote screen), ContinuousUpdates -313, compression level 0-9 (-256..-247).
 */
export declare const RFB_ALLOWED_ENCODINGS: readonly number[];
/** Kept when a SetEncodings would otherwise be empty, so the view always has one encoding. */
export declare const RFB_FALLBACK_ENCODING = 0;
/**
 * RFB client message types the page may send: SetPixelFormat 0, SetEncodings 2, FramebufferUpdateRequest 3, KeyEvent 4,
 * PointerEvent 5 (the plain 6-byte form only), ClientCutText 6 (non-negative length), EnableContinuousUpdates 150. RFB messages
 * carry no length, so any other type cannot be skipped: the view ends.
 */
export declare const RFB_CLIENT_TYPES: readonly number[];
