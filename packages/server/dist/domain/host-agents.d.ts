export interface RunResult {
    readonly code: number;
    readonly stdout: string;
    readonly stderr: string;
}
/** Runs one program with its arguments (never through a shell). */
export interface HostRunner {
    run(cmd: string, args: readonly string[]): Promise<RunResult>;
}
export type FolderRefusal = "folder_not_absolute" | "folder_missing" | "folder_outside_home" | "folder_is_home" | "folder_in_data" | "folder_unsafe";
/**
 * The row's folder rule: inside the owner's home folder, not the home folder itself, and not inside Orcie's data folder.
 * Paths are compared after resolving symlinks (`realpath`), so a link inside home that points elsewhere is judged by its target.
 * `realpath` returns undefined for a folder that doesn't exist.
 */
/** The folder as typed: `~` alone or `~/…` is the owner's home; anything else is returned unchanged (and judged by hostFolderRefusal). */
export declare function expandHome(folder: string, home: string): string;
export declare function hostFolderRefusal(folder: string, o: {
    home: string;
    dataDir: string;
    realpath: (p: string) => string | undefined;
}): FolderRefusal | undefined;
/** The tmux session of a host agent; the owner can watch it with `tmux attach -t orcie-<agent id>`. */
export declare const sessionName: (agentId: string) => string;
/** Claude Code prints this while a turn runs; when it is gone and the screen holds still, the session is idle. */
export declare const BUSY_MARK = "esc to interrupt";
/** Claude Code's first-run questions, which the pre-seeded config answers; one on screen means the seed didn't hold. */
export declare const FIRST_RUN_DIALOG: RegExp;
export declare function inputLines(screen: string): string[];
/**
 * QA on 7a229137: the prompt counts only in the input box, not a "> " quoted in the agent's output above it. Ready means the input
 * line is the bare prompt (commander: "\u276f" and whitespace), so a first-run dialog's "\u276f 1. Yes" choice never counts.
 */
export declare const readyPrompt: (screen: string) => boolean;
/**
 * QA on 1b7c2b1f: a first-run dialog on screen, never the transcript. With an input box (two rules) only what is below the last
 * rule is looked at; the transcript is above the box, so a reply that talks about "use this API key" never counts. A fresh
 * session showing the dialog has no transcript yet, so without a box the whole screen is looked at.
 */
export declare function firstRunDialog(screen: string): boolean;
/** The prompt still holds a paste: Claude Code's placeholder in the input box. */
export declare const holdsPaste: (screen: string) => boolean;
export interface TmuxBridge {
    alive(agentId: string): Promise<boolean>;
    /** Starts the session in `folder` running `command` (argv), with `env` set in the session only. False: tmux refused. */
    start(agentId: string, folder: string, command: readonly string[], env: Readonly<Record<string, string>>): Promise<boolean>;
    stop(agentId: string): Promise<void>;
    /** Types `text` in and presses Enter. Long text goes in through a tmux buffer from a private file, never as typed keys. */
    type(agentId: string, text: string): Promise<boolean>;
    /** The last lines of the screen (joined wrapped lines), or "" when the session is gone. */
    screen(agentId: string, lines?: number): Promise<string>;
    /** Escape: Claude Code stops the running turn. */
    interrupt(agentId: string): Promise<void>;
    /** Idle: not showing the busy mark, and the screen the same on two looks `gapMs` apart. */
    idle(agentId: string, gapMs?: number): Promise<boolean>;
}
export interface TmuxBridgeDeps {
    runner: HostRunner;
    /** Writes `text` to a new private file (mode 600) and returns its path; `remove` deletes it after tmux read it. */
    tempFile: {
        write(text: string): string;
        remove(path: string): void;
    };
    sleep(ms: number): Promise<void>;
    /** The tmux program (default "tmux"). */
    tmux?: string;
    /** Whether a process is still running (default: signal 0), and how to end one (default: process.kill). */
    pidAlive?(pid: number): boolean;
    kill?(pid: number, signal: "SIGTERM" | "SIGKILL"): void;
    /** How long stop() waits for Claude Code to exit before it is killed (default 10 s). */
    exitMs?: number;
    /** How long type() waits for the ready prompt (default 30 s), and its polling step (default 100 ms). */
    readyMs?: number;
    typeStepMs?: number;
}
export declare function createTmuxBridge(d: TmuxBridgeDeps): TmuxBridge;
export type HostState = "running" | "stopped" | "crashed";
export interface HostSessions {
    /** What the agent and Health check show. */
    state(agentId: string): HostState;
    /** Starts the session if it isn't running (the owner's Restart, a turn, `up`). Clears a crash. */
    start(agentId: string): Promise<HostState>;
    /** Ends it on purpose (lay off, the switch off, `down`): not a crash. */
    stop(agentId: string): Promise<void>;
    /** The watchdog's look: a session that died without `stop` is restarted once; dying again leaves it crashed. */
    check(agentId: string): Promise<HostState>;
    /** Every agent this knows of, for the switch-off and `down`. */
    known(): readonly string[];
}
export interface HostSessionsDeps {
    bridge: TmuxBridge;
    /** The agent's folder, the command line and the session env, built fresh for each start (the per-start settings file). */
    launch(agentId: string): {
        folder: string;
        command: readonly string[];
        env: Readonly<Record<string, string>>;
    } | undefined;
    audit(kind: string, agentId: string): void;
}
export declare function createHostSessions(d: HostSessionsDeps): HostSessions;
/**
 * The per-turn settings file passed with `--settings` (row D114: written fresh and read-only before every turn, in Orcie's data
 * folder, never in the agent's working folder). The same hooks as a container agent's managed settings (D39, D69): every tool
 * call asks Orcie first, and a non-zero exit blocks it. On the host these are a guard against mistakes, not a wall: the agent runs
 * as the owner and could edit the file.
 */
export declare function hostSettings(o: {
    node: string;
    preHook: string;
    postHook: string;
}): Record<string, unknown>;
/**
 * The reply of a turn from Claude Code's transcript (JSON lines, in the agent's own config folder inside Orcie's data): the text of
 * the assistant entries after the last entry of the owner's prompt, lines from `fromLine` on. Tool calls and tool results are left
 * out; a line that doesn't parse is skipped. Undefined: no assistant text yet.
 */
export declare function replyFromTranscript(jsonl: string, fromLine?: number): string | undefined;
export type HostTurnResult = {
    ok: true;
    text: string;
} | {
    ok: false;
    reason: "not_running" | "busy" | "type_failed" | "timeout" | "no_reply";
};
/** The agent's newest transcript file and its text (both "" when none yet). */
export interface HostTranscript {
    path: string;
    text: string;
}
export interface HostTurnDeps {
    bridge: TmuxBridge;
    /** The agent's newest transcript as it is now. A restarted session writes a new file, so the turn's offset is kept per path. */
    transcript(agentId: string): HostTranscript;
    sleep(ms: number): Promise<void>;
    now(): number;
    pollMs?: number;
    /** How long to wait for the session to be idle before typing the batch in (default 2 min). */
    waitIdleMs?: number;
}
/**
 * One turn: only when the session is idle (the next batch waits, D114), type the prompt in, wait for Claude Code to start and then
 * be idle again, and read the reply from the transcript lines written since. `timeoutMs` bounds the whole turn; on a timeout the
 * running turn is interrupted.
 */
export declare function runHostTurn(d: HostTurnDeps, agentId: string, prompt: string, timeoutMs: number): Promise<HostTurnResult>;
