export declare function scrubTokens(text: string): string;
/** Cuts text to at most `max` bytes of UTF-8 without splitting a character. */
export declare function capUtf8(text: string, max: number): {
    text: string;
    bytes: number;
    truncated: boolean;
};
