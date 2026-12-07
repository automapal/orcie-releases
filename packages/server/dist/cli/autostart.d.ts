import { type Deps } from "./ops.js";
export interface AutostartDeps {
    /** "darwin", "linux", ... */
    readonly platform: string;
    /** The user's home folder; the LaunchAgent goes in ~/Library/LaunchAgents. */
    readonly home: string;
    /** The user id, for launchctl's gui/<uid> domain. */
    readonly uid: number;
    /** The command a login should run: the `orcie` launcher as the user calls it (a brew link stays valid across upgrades). */
    readonly launcher: string;
    /** PATH for the LaunchAgent: launchd's own has neither Node nor Docker. */
    readonly path: string;
    /** The user's login name (Linux: `loginctl enable-linger <user>`). */
    readonly user?: string;
    /** Whether a person can answer a sudo password prompt; without one, sudo runs with -n and fails at once (QA). */
    readonly tty?: boolean;
}
/** One LaunchAgent per install (its Docker namespace), so a second stack on the machine gets its own. */
export declare const labelFor: (d: Deps) => string;
export declare const watchLog: (d: Deps) => string;
/** The LaunchAgent: runs `orcie watch` at login and again whenever it exits; only this install's settings are passed. */
export declare function plist(d: Deps, a: AutostartDeps, label: string): string;
/** Linux (D86): a systemd user unit per install, never a system one. */
export declare const unitNameFor: (d: Deps) => string;
/** The user unit: `orcie watch` from boot (with linger) and again whenever it exits; only this install's settings are passed. */
export declare function unit(d: Deps, a: AutostartDeps): string;
/** `orcie autostart on | off | status`: a LaunchAgent on macOS, a systemd user service on Linux. */
export declare function autostart(d: Deps, a: AutostartDeps, args: readonly string[]): Promise<number>;
export interface WatchOptions {
    readonly intervalMs?: number;
    /** Failed health checks in a row before a restart. */
    readonly failLimit?: number;
    /** Tests: stop after this many checks. */
    readonly maxChecks?: number;
    /** Stops the loop (SIGTERM from launchd). */
    readonly stopped?: () => boolean;
    /** This install's own files: when an upgrade removes them, the watchdog exits so launchd starts the new one. */
    readonly ownFile?: string;
}
/**
 * `orcie watch`: starts the server if it is not running, then checks /api/health every 20 s. After 3 failures in a row it
 * stops and starts it again (as the old watchdog). It never touches another install: it acts only through `up` and `down`.
 */
export declare function watch(d: Deps, o?: WatchOptions): Promise<number>;
/** The launcher's own path as given in ORCIE_LAUNCHER, when it is a file that exists. */
export declare function launcherFrom(env: NodeJS.ProcessEnv, root: string): string;
