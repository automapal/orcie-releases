/** `f_` plus 22 URL-safe characters (16 random bytes); nothing from the client is in it. */
export declare const isFileId: (s: unknown) => s is string;
/**
 * The name the owner sent (`X-Orcie-File-Name`, percent-encoded UTF-8) as it is shown: its base name only (no directory, no
 * "." or ".."), the characters above removed, trimmed, at most FILE_LIMITS.nameMax characters (code points, never half a
 * surrogate pair), "file" if nothing is left. It is shown only, never used as a path.
 */
export declare function cleanFileName(header: string | undefined): string;
/**
 * The stored type, read from the first bytes only; the declared type and the name are never used. Images on
 * INLINE_IMAGE_TYPES, PDF, ZIP (and the office formats built on it), gzip; text that is valid UTF-8 with no NUL is text/plain,
 * except markup (it starts with "<": HTML, SVG, XML), which is stored as application/octet-stream like anything unknown, so
 * nothing that could run in a browser is ever stored as itself.
 */
export declare function detectType(head: Uint8Array): string;
export declare const isInlineImage: (contentType: string) => boolean;
/**
 * Content-Disposition for a stored name: `filename*=UTF-8''<percent-encoded>` plus an ASCII `filename="..."` fallback with
 * quotes, backslashes and every control or non-ASCII character dropped, so no name can break the header (contract files.ts).
 */
export declare function contentDisposition(kind: "inline" | "attachment", name: string): string;
/** Unattached uploads go after this long (contract files.ts). */
export declare const UNATTACHED_TTL_MS: number;
