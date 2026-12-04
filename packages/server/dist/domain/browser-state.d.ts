import { type BrowserState } from "@orcie/contract";
/** Plain text, no control or bidi-override characters, at most `max` characters. */
export declare function cleanText(v: unknown, max: number): string | undefined;
export declare function browserStateOf(raw: unknown): (BrowserState & {
    readonly running: boolean;
}) | undefined;
/** A screenshot from the sidecar: base64 PNG, at most 20 MB, checked by its signature. */
export declare function screenshotOf(raw: unknown): Buffer | undefined;
