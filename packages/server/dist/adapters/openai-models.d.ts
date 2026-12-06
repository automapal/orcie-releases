/** tools/versions.env CODEX_VERSION (a test checks they match): the list depends on the client version asking. */
export declare const CODEX_CLIENT_VERSION = "0.174.0";
/** The listed slugs of a /models answer, or undefined if it isn't one. */
export declare function parseCodexModels(body: unknown): string[] | undefined;
/**
 * A reader of the account's list: cached 10 minutes per account (1 minute after a failure), one request at a time. Undefined
 * when signed out, or when the list can't be had (network, a refusal, an answer that isn't a list): the caller keeps the
 * built-in list then.
 */
export declare function accountModelsReader(o: {
    credential(): Promise<string | undefined>;
    fetch?: typeof fetch;
    base?: string;
    now?(): number;
}): () => Promise<readonly string[] | undefined>;
