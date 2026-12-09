export declare const PAIR_CODE_LABEL = "orcie-pair-code-v1";
export declare const PAIR_COMMIT_LABEL = "orcie-pair-commit-v1";
/** A's commitment, sent first: a hash of A's key and A's random value, so A cannot pick its key after seeing B's. */
export declare function pairCommit(keyA: Uint8Array, nonceA: Uint8Array): string;
/** B checks A's reveal against the commitment it received first. */
export declare function checkReveal(commit: string, keyA: Uint8Array, nonceA: Uint8Array): boolean;
export interface PairTranscript {
    nameA: string;
    nameB: string;
    keyA: Uint8Array;
    keyB: Uint8Array;
    nonceA: Uint8Array;
    nonceB: Uint8Array;
}
/** SHA-256 over the label, both names, both keys and both random values, in this fixed order. Both sides sign this. */
export declare function pairTranscriptHash(t: PairTranscript): Buffer;
/** First 4 bytes of the transcript hash as a big-endian integer, mod 1,000,000, zero-padded to 6 digits. */
export declare function pairCode(t: PairTranscript): string;
/** "123 456" for display. */
export declare function formatPairCode(code: string): string;
