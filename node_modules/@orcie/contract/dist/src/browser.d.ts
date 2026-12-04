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
export type BrowserRefusal = "browser_off" | "browser_down" | "not_holding" | "bad_body";
