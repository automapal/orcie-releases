import type { DecideTool, ToolDecisionResult, ToolHandler } from "../ports.js";
import type { HostKeys } from "./host-tunnel.js";
/**
 * Claude Code's file tools, allowed only on a path inside the agent's own folder (lead, 2026-12-14): the real path of the target
 * (or of its nearest existing parent, for a new file) must be inside the folder's real path and not in Orcie's data folder.
 * Bash stays refused: it can't be confined to a folder, and on a host agent it runs with the owner's full rights (request #128).
 */
export declare const HOST_FILE_TOOLS: readonly string[];
/** The file tools that change files: also refused under .git/, .claude/ and on .mcp.json (lead, 2026-12-14). */
export declare const HOST_WRITE_TOOLS: readonly string[];
/**
 * The search tools, with the same folder check on their `path` (lead, 2026-12-14): the pattern (and Grep's `glob`) may not be
 * absolute or hold `..`, and the search folder is walked first: a symlink in it that leads out of the folder, a file with another
 * hard link, or more than HOST_SEARCH_MAX entries refuses the call (the hook sees the call, never its results).
 */
export declare const HOST_SEARCH_TOOLS: readonly string[];
export declare const HOST_SEARCH_MAX = 10000;
/**
 * The tools a host agent may call, by exact name: the file tools above (inside its folder) and Orcie's own tools. No Bash, no
 * vault (its lockdown is a guard against mistakes on the Mac, not a wall), no hiring, no Orcie files, no web and no browser.
 */
export declare const HOST_TOOLS: readonly string[];
/** The running turn of each host agent: its decision, from the router (taint, guests, the vault lockdown). */
export interface HostTurns {
    /**
     * Marks a turn as running; the returned function ends it. QA on 025dcd19: the router may run turns of one agent in several
     * conversations at once, but its one tmux session takes one turn at a time; a second begin while a turn is running returns
     * undefined and leaves the first turn's entry (its handler and decision) alone, so its calls never run in another's context.
     */
    begin(agentId: string, decide: DecideTool | undefined, call?: ToolHandler): (() => void) | undefined;
    /** `call` is the turn's own tool handler (slice 2b: Orcie's tools over MCP run through it, as a container agent's do). */
    current(agentId: string): HostTurn | undefined;
}
export interface HostTurn {
    readonly decide: DecideTool | undefined;
    readonly call: ToolHandler | undefined;
}
export declare function createHostTurns(): HostTurns;
/**
 * Why a file tool's path is refused, or undefined when it is inside the folder. A relative path is taken from the folder (Claude
 * Code's working folder). Symlinks are followed: an existing target by its own real path, a new one by its nearest existing
 * parent's (what is left below that parent doesn't exist, so it holds no link). A file with more than one hard link is refused:
 * its other name may be anywhere on the Mac.
 */
export declare function hostFileRefusal(path: unknown, o: {
    folder: string;
    dataDir: string;
}): string | undefined;
/**
 * Why a write is refused inside the folder: under a `.git` or `.claude` folder at any depth (git hooks; the Claude Code settings
 * and hooks that launch isolation locks out), or a `.mcp.json`. Compared without letter case (a Mac's disk usually ignores it).
 * The accepted risk (lead): .envrc, package.json scripts and Makefiles can still run as the owner later; the Hire warning says so.
 */
export declare function hostProtectedWrite(path: string, folder: string): string | undefined;
/** Walks the search folder without following links: a link out, a hard-linked file or too many entries refuses the search. */
export declare function hostSearchRefusal(input: Record<string, unknown>, tool: string, o: {
    folder: string;
    dataDir: string;
}, max?: number): string | undefined;
export interface HostHookDeps {
    keys: Pick<HostKeys, "who">;
    /** The agent's own folder and Orcie's data folder, for the file tools. */
    files(agentId: string): {
        folder: string;
        dataDir: string;
    } | undefined;
    turns: HostTurns;
    enabled(): boolean;
    /** Whether the agent is a host agent now (laid off or not host: refused). */
    isHost(agentId: string): boolean;
    audit(agentId: string, detail: string): void;
}
export declare const HOST_HOOK_MAX: number;
/** One decision. `key` is the bearer the hook sent; `body` is {tool, input}. Never throws. */
export declare function hostHookDecide(d: HostHookDeps, key: string | undefined, body: unknown): ToolDecisionResult & {
    status: number;
};
/**
 * The PreToolUse hook script (run by the node Orcie names, never the folder's). It allows a call only on Orcie's explicit
 * `allow: true`; a refusal, a timeout, no answer, a bad answer or a crash blocks it (exit 2, the reason on stderr). The URL and
 * key come from the session's env (ORCIE_HOST_HOOK, ANTHROPIC_API_KEY), set by Orcie at launch.
 */
export declare const HOST_PRE_HOOK = "\"use strict\";\nconst block = (why) => { process.stderr.write(\"Orcie: \" + why + \"\\n\"); process.exit(2); };\nprocess.on(\"uncaughtException\", () => block(\"the tool check failed\"));\nprocess.on(\"unhandledRejection\", () => block(\"the tool check failed\"));\nconst url = process.env.ORCIE_HOST_HOOK, key = process.env.ANTHROPIC_API_KEY;\nif (!url || !/^http:\\/\\/127\\.0\\.0\\.1:\\d{2,5}\\/host-hook\\/decide$/.test(url) || !key) block(\"the tool check is not available\");\nconst parts = []; let size = 0;\nconst t = setTimeout(() => block(\"the tool check could not read the call\"), 5000);\nprocess.stdin.on(\"data\", (c) => { size += c.length; if (size > 1048576) block(\"the call is too large\"); parts.push(c); });\nprocess.stdin.on(\"end\", async () => {\n  clearTimeout(t);\n  let input; try { input = JSON.parse(Buffer.concat(parts).toString(\"utf8\")); } catch { block(\"the tool check could not read the call\"); }\n  if (!input || typeof input.tool_name !== \"string\") block(\"the tool check could not read the call\");\n  const ac = new AbortController(); const timer = setTimeout(() => ac.abort(), 10000);\n  let d;\n  try {\n    const r = await fetch(url, { method: \"POST\", signal: ac.signal, headers: { authorization: \"Bearer \" + key, \"content-type\": \"application/json\" }, body: JSON.stringify({ tool: input.tool_name, input: input.tool_input ?? null }) });\n    d = await r.json();\n  } catch { block(\"the tool check did not answer\"); } finally { clearTimeout(timer); }\n  if (d && d.allow === true) { process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: \"PreToolUse\", permissionDecision: \"allow\", permissionDecisionReason: \"allowed by Orcie\" } })); process.exit(0); }\n  block(d && typeof d.reason === \"string\" ? d.reason.slice(0, 300) : \"refused by Orcie\");\n});\n";
