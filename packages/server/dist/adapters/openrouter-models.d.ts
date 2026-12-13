/** The tool-capable ids of a /models answer, or undefined if it isn't one. */
export declare function parseOpenRouterModels(body: unknown): string[] | undefined;
export declare function openrouterModelsReader(o?: {
    fetch?: typeof fetch;
    base?: string;
    now?(): number;
}): () => Promise<readonly string[] | undefined>;
