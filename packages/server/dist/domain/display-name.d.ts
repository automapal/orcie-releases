/** The form two names are compared in: normalised, accents and invisibles gone, lower case, look-alikes mapped to Latin. */
export declare function nameKey(name: string): string;
export declare const NAME_MAX = 40;
/**
 * The name to show for a member. `taken` holds the names that must stay unmistakable: the owner, every agent, every room, and the
 * display names of other people. A name that equals one of them, or "user" or "system", gets " (member)". A name that mixes
 * look-alike scripts is replaced by `fallback` (the part of the email before the "@", cleaned), or "Member" when that is empty too.
 */
export declare function sanitizeDisplayName(raw: string, taken: Iterable<string>, fallback?: string): string;
