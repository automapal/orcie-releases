import { type VmSize } from "@orcie/contract";
export declare const COLIMA_PROFILE = "orcie";
export declare const DOCKER_CONTEXT = "colima-orcie";
/** How long an opened Docker Desktop or OrbStack may take to answer. */
export declare const APP_START_MS = 120000;
/** How long `docker version` may take: a half-started Docker Desktop or a stuck socket counts as not answering after this. */
export declare const PROBE_MS = 10000;
/** Where Homebrew puts its commands (Apple silicon, Intel): looked at even when the shell's PATH doesn't list them yet. */
export declare const BREW_BIN_DIRS: readonly ["/opt/homebrew/bin", "/usr/local/bin"];
export interface EngineEnv {
    /** process.platform. */
    readonly platform: string;
    /** macOS only: the Darwin kernel's major version (22 is macOS 13, the first with Apple's own VM framework for Colima). */
    readonly darwinMajor?: number;
    /** The machine itself, for the VM's size. */
    readonly host: {
        readonly cpus: number;
        readonly memGiB: number;
    };
    /** The user's home folder (tests give a temporary one). */
    readonly home: string;
    /** The shell's PATH. */
    readonly path: string;
    readonly exists: (p: string) => boolean;
    /** Linux: the text of /etc/os-release, to print the right commands. */
    readonly osRelease?: string;
}
export interface EngineIo {
    readonly env: EngineEnv;
    /** Installed with `brew install --cask` (a release package): the engine came with it, so nothing is offered or asked. */
    readonly cask: boolean;
    /** A person at a terminal. Without one, and without --yes, every offer is a no and nothing waits for an answer. */
    readonly interactive: boolean;
    readonly yes: boolean;
    /** `timeoutMs`: the command is killed after this long (and reports a failure). */
    readonly run: (cmd: string, args: readonly string[], opts?: {
        cwd?: string;
        inherit?: boolean;
        timeoutMs?: number;
    }) => Promise<{
        code: number;
        stdout: string;
        stderr: string;
    }>;
    readonly log: (line: string) => void;
    readonly confirm: (question: string, fallback: boolean) => Promise<boolean>;
    readonly sleep: (ms: number) => Promise<void>;
    readonly now: () => number;
}
export type EngineResult = {
    readonly ok: true;
    readonly how: "running" | "docker-desktop" | "orbstack" | "colima";
    readonly size?: VmSize;
} | {
    readonly ok: false;
    readonly fix: string;
};
/**
 * A command by name: the PATH first, then Homebrew's folders on a Mac, then any extra folders given. Relative PATH entries
 * (".", "bin") are skipped, so a `docker` in whatever folder setup runs from is never run.
 */
export declare function findCommand(env: EngineEnv, name: string, extra?: readonly string[]): string | undefined;
/** Asks once for an install on a clone; --yes says yes; no terminal says no, without waiting. */
export declare function offer(io: EngineIo, question: string): Promise<boolean>;
/**
 * Makes sure Docker answers. `setup` may install on a clone (with a yes); `up` (and the login watchdog, which runs it) only
 * starts what is already installed and never asks. Says what it does in plain words, with how long it took.
 */
export declare function ensureEngine(io: EngineIo, mode: "setup" | "up"): Promise<EngineResult>;
/**
 * Adds `dir` to `cliPluginsExtraDirs` in ~/.docker/config.json and changes nothing else: other keys (registry logins included)
 * and folders already listed stay. Broken JSON is left untouched. Written to a temporary file in the same folder, then renamed
 * over the original, keeping its permissions (0600 for a new file). A symlinked file (dotfiles) is written at its target, so
 * the link stays. A failed write (read-only home, full disk, a folder owned by root) removes the temporary file and reports
 * "unwritable"; nothing throws. The file's contents never go to output.
 */
export declare function addPluginDir(home: string, dir: string): "present" | "added" | "broken" | "unwritable";
/** Linux: Docker needs an administrator, so Orcie prints the commands for this system and runs none of them. */
export declare function linuxFix(osRelease?: string): string;
