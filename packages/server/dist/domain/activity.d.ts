/**
 * Live activity lines for the owner (web-ui design §6 and §8.3). The summary is built here, from the tool name and an explicit
 * allow-list of argument fields per platform tool. Tool output, message text, notes and anything from the vault are never used,
 * and a tool that is not listed shows its name only.
 */
export declare const ACTIVITY_SUMMARY_MAX = 120;
/** A tool name fit to show: platform tools lose their MCP prefix; anything odd becomes "tool". */
export declare function toolLabel(name: string): string;
/** True for a provider stream event that reports a platform tool call; those are shown from the call itself, not twice. */
export declare const isPlatformToolEvent: (name: string) => boolean;
/** "tool" or "tool "argument"", at most ACTIVITY_SUMMARY_MAX characters. */
export declare function activitySummary(name: string, args?: unknown): string;
