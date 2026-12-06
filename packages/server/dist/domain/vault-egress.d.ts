/**
 * Browser steps on the open page allowed after a get: the lead's exact list (QA on D37, 0.0.80), what a sign-in needs (type the
 * password, press sign in, answer a dialog) and looking at the page. Everything else is refused, an unknown name too:
 * browser_evaluate and browser_run_code_unsafe (page script can fetch anywhere with the password), browser_network_request(s)
 * (request bodies), browser_console_messages (a page can log it), browser_file_upload, browser_drag, browser_drop, and
 * browser_tabs (the agent service passes no arguments for a step without a URL, so a new tab can't be told from a list), and
 * browser_navigate_back until D69's proxy hold is in (QA: going back can reload a page on another host from earlier). A step
 * that names a URL is held to the entry's host. The page's own loads are the proxy hold's (D69). The browser sidecar's MCP bridge
 * enforces the same list itself while held (packages/browser/src/hold.mjs SAFE_AFTER_GET; a test keeps the two equal).
 */
export declare const BROWSER_SAFE_AFTER_GET: ReadonlySet<string>;
export interface Held {
    readonly service: string;
    readonly secret: string;
    readonly host: string | undefined;
}
export interface Decision {
    readonly allow: boolean;
    readonly reason?: string;
}
/** The host of an https URL, lower case, or undefined. Anything else (http, user-info, garbage) has none. */
export declare function httpsHost(v: unknown): string | undefined;
export interface VaultEgress {
    /** A turn fetched a secret: from now until `end(turnKey)`, the rules apply to every turn of this agent. */
    hold(agentId: string, turnKey: string, h: Held): void;
    /** The turn is over (finished, failed or stopped). */
    end(agentId: string, turnKey: string): void;
    /** Whether this turn fetched a secret (its provider session must then never be resumed). */
    heldBy(turnKey: string): boolean;
    /** Whether any in-flight turn of the agent holds a secret. */
    holding(agentId: string): boolean;
    /** The held entries' hosts for the agent, each once (empty: no hold). The browser sidecar's own hold (D69) uses them. */
    hosts(agentId: string): string[];
    /** The decision for one call of `tool` with `input`, for this agent now. */
    decide(agentId: string, tool: string, input: unknown): Decision;
}
/** `onClear`: the agent's last holding turn ended (its browser sidecar's hold is lifted then, D69). */
export declare function createVaultEgress(o?: {
    onClear?: (agentId: string) => void;
}): VaultEgress;
