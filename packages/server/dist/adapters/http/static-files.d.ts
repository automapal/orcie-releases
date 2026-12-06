/** The encodings the web build writes beside each hashed asset (apps/web/vite.config.ts), best first. */
export type StaticEncoding = "br" | "gzip";
/**
 * The best encoding the client accepts, from its Accept-Encoding header, honouring q-values: "br;q=0" refuses br, "*" covers what
 * is not named, and among equal q-values br wins over gzip. undefined means send the file as it is.
 */
export declare function pickEncoding(header: string | string[] | undefined): StaticEncoding | undefined;
/**
 * A content-hashed build file, which never changes under the same name: the same rule the relay uses (Vite's `name-HASH.ext`
 * under /assets/). A file put in /assets/ by hand without a hash is not cached for a year (QA on #126).
 */
export declare const isHashedAsset: (path: string) => boolean;
/**
 * Cache-Control for a static file: hashed assets are kept a year and never revalidated; everything else (index.html, the icons,
 * the manifest) is checked every time, so a new build shows on the next load. The API and downloads keep no-store (elsewhere).
 */
export declare const staticCacheControl: (path: string) => string;
/**
 * The precompressed file beside `file` for `enc`, when the build wrote one and it really lies under `webRoot` (a symlink out of
 * the folder is refused, like the plain file). `file` must already be a realpath under `webRoot`.
 */
export declare function precompressed(webRoot: string, file: string, enc: StaticEncoding): string | undefined;
