import { type BrowserState } from "@orcie/contract";
import type { ToolContext } from "../ports.js";
/** D45: requests for help that reach the owner, per agent per day. */
export declare const BROWSER_HELP_PER_DAY = 6;
/** Plain text, no control or bidi-override characters, at most `max` characters. */
export declare function cleanText(v: unknown, max: number): string | undefined;
export declare function browserStateOf(raw: unknown): (BrowserState & {
    readonly running: boolean;
}) | undefined;
/** A screenshot from the sidecar: base64 PNG, at most 20 MB, checked by its signature. */
export declare function screenshotOf(raw: unknown): Buffer | undefined;
/** Widths a browser thumbnail may have (bundle ruling): anything else is refused, so a caller can't ask for any size. */
export declare const THUMB_WIDTHS: readonly [320, 480, 960];
export type ThumbWidth = (typeof THUMB_WIDTHS)[number];
/** `?w=` exactly "320", "480" or "960", given once; no w at all is the full PNG. The raw strings are compared, never parsed. */
export declare const thumbWidthOf: (vs: readonly string[]) => ThumbWidth | undefined | "bad";
/** The sidecar's JPEG thumbnail, checked like the PNG: base64, bounded, and a JPEG start. */
export declare function thumbnailOf(raw: unknown): Buffer | undefined;
/**
 * B4: request_browser_help. Refused in a tainted turn (GATED, before this runs) and for an agent without its browser. The first
 * call marks help pending in the sidecar and tells the owner in the turn's conversation; every call then waits up to
 * BROWSER_HELP_WAIT_S for the owner to hand back. If the owner has not, the agent is told to call again; the owner is not told
 * twice. The result is the owner's note, the owner's own words.
 */
export declare function createBrowserHelp(d: {
    hasBrowser(agentId: string): boolean;
    agentName(agentId: string): string;
    /** D30: any in-flight turn of the agent tainted. */
    agentTainted(agentId: string): boolean;
    /** The day for the daily limit (UTC date). */
    today(): string;
    control(agentId: string, cmd: Record<string, unknown>, timeoutMs?: number): Promise<Record<string, unknown> | undefined>;
    tellOwner(agentId: string, conversationId: string, text: string): void;
    audit(agentId: string, tainted: boolean): void;
    noteState(agentId: string, st: BrowserState & {
        running: boolean;
    }): void;
}): (ctx: ToolContext, reason: string) => Promise<string>;
