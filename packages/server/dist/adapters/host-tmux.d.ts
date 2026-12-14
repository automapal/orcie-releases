import { type HostRunner, type HostTranscript } from "../domain/host-agents.js";
/** The only variables the tmux client (and so the tmux server and every session) inherits. */
export declare const TMUX_ENV_KEYS: readonly ["PATH", "HOME", "USER", "LOGNAME", "LANG", "LC_ALL", "LC_CTYPE", "TERM", "TMPDIR", "SHELL"];
export declare function bareEnv(from: NodeJS.ProcessEnv): Record<string, string>;
export declare function execRunner(o?: {
    env?: NodeJS.ProcessEnv;
    timeoutMs?: number;
}): HostRunner;
/** The agent's own folder in the data folder: `<dataDir>/host-agents/<id>`, mode 700. */
export declare function hostAgentDir(dataDir: string, agentId: string): string;
/** Private files for typed-in batches: a random name, mode 600, in the agent's own tmp folder, removed after tmux read it. */
export declare function privateTempFiles(dir: string): {
    write(text: string): string;
    remove(path: string): void;
};
/** Writes the settings file fresh and read-only (0400): an old one is removed first, so the agent can't have edited it in between. */
export declare function writeHostSettings(dir: string, o: {
    node: string;
    preHook: string;
    postHook: string;
}): string;
/**
 * D114 slice 2b: the --mcp-config file, naming only Orcie's MCP endpoint with this session's key, written fresh and read-only
 * (0400) at each start in the agent's own Orcie folder (which the file tools refuse). With --strict-mcp-config no other MCP
 * server is read (not the folder's .mcp.json, not the user's).
 */
export declare function writeHostMcpConfig(dir: string, o: {
    url: string;
    sessionKey: string;
}): string;
/**
 * The newest transcript of the agent's Claude Code: `<config>/projects/<project>/<session>.jsonl`, read whole, with its path
 * (both "" when none yet). Each new session writes a new file, so a turn keys its offset to the path (commander's walk on eb578929).
 * Only the agent's own config folder is looked at.
 */
export declare function readTranscript(configDir: string): HostTranscript;
/**
 * The command line and session env for one start. The model goes through Orcie's tunnel with a key bound to this session
 * (`baseUrl`, `sessionKey`); no key of the owner's is set, and the config folder is the agent's own.
 */
export declare function hostLaunch(o: {
    claude: string;
    dir: string;
    settingsPath: string;
    baseUrl: string;
    sessionKey: string;
    model?: string; /** D114 slice 2: the hook decision endpoint, for the PreToolUse hook. */
    hookUrl?: string; /** Slice 2b: writeHostMcpConfig's file. */
    mcpConfigPath?: string;
}): {
    command: readonly string[];
    env: Readonly<Record<string, string>>;
};
/**
 * QA on 7fd9f653: a fresh CLAUDE_CONFIG_DIR shows Claude Code's first-run screens (onboarding, "use this API key?", trust this
 * folder), which would take the typed batch. The agent's own `.claude.json` is written before each start with those answered:
 * onboarding done, this session's key approved (Claude Code keeps its last 20 characters), and the folder trusted. Other
 * fields an earlier run wrote are kept.
 */
export declare function seedClaudeConfig(configDir: string, folder: string, sessionKey: string): string;
