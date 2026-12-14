export declare const SERVER_USER = "orcie";
/** The service user's home and state root (0700). The data folder and the config folder (the server key) are siblings in it:
 *  the server refuses a key file inside the data folder, so a backup of the data never carries the key. */
export declare const SERVER_HOME = "/var/lib/orcie";
export declare const SERVER_DATA = "/var/lib/orcie/data";
export declare const SERVER_CONFIG = "/var/lib/orcie/config";
export declare const SERVER_ENV_FILE = "/etc/orcie/orcie.env";
export declare const SERVER_UNIT_FILE = "/etc/systemd/system/orcie.service";
export interface ServerIo {
    readonly platform: string;
    readonly arch: string;
    /** The effective user id: setup and uninstall need root. */
    readonly uid: number;
    /** A person at a terminal; without one `--yes` is required. */
    readonly interactive: boolean;
    /** The `orcie` launcher as an absolute path, and the folder Orcie is installed in. */
    readonly launcher: string;
    readonly root: string;
    /** PATH for the unit: the service's own has neither Node nor Docker. */
    readonly path: string;
    readonly exists: (p: string) => boolean;
    /** Owner id and permission bits of a path (the program folder must be root's and not writable by others). */
    readonly stat: (p: string) => {
        uid: number;
        mode: number;
    } | undefined;
    readonly read: (p: string) => string | undefined;
    readonly write: (p: string, content: string, mode: number) => void;
    readonly mkdir: (p: string, mode: number) => void;
    readonly remove: (p: string, recursive?: boolean) => void;
    readonly run: (cmd: string, args: readonly string[], opts?: {
        inherit?: boolean;
    }) => Promise<{
        code: number;
        stdout: string;
        stderr: string;
    }>;
    readonly ask: (question: string) => Promise<string>;
    readonly log: (line: string) => void;
}
/** On a server install only the system unit may start Orcie, so it always runs under the unit's hardening and `systemctl stop` ends it.
 *  systemd gives every process of a unit INVOCATION_ID; setup's own first run is let through by the flag only it sets. */
export declare function serverStartRefusal(env: NodeJS.ProcessEnv): string | undefined;
export interface ServerFlags {
    readonly yes?: boolean;
    readonly name?: string;
    readonly port?: number;
    readonly purge?: boolean;
}
/** The unit's hardening, one per line, so a test fails when any is dropped. */
export declare const HARDENING: readonly ["NoNewPrivileges=yes", "ProtectSystem=strict", "ReadWritePaths=/var/lib/orcie", "ProtectHome=yes", "PrivateTmp=yes"];
/** The env file: only where the data is, which workspace and the port. Never a secret (the token and keys stay in the data folder). */
export declare function serverEnvFile(port: number, workspace?: string): string;
/** The system unit: `orcie watch` as the service user from boot, restarted whenever it exits, logging to journald. */
export declare function serverUnit(launcher: string, path: string): string;
/** What this box is, from /etc/os-release: only Ubuntu 22.04/24.04 and Debian 12 are supported. */
export declare function supportedOs(osRelease: string): boolean;
export declare function serverSetup(io: ServerIo, flags?: ServerFlags): Promise<number>;
export declare function serverUninstall(io: ServerIo, flags?: ServerFlags): Promise<number>;
