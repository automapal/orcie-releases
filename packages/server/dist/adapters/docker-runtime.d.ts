import type { ContainerRuntime } from "../ports.js";
/** Starts a long-running docker command with stdin and stdout as streams (the live view); injectable for tests. */
export type Spawn = (argv: readonly string[]) => {
    stdin: NodeJS.WritableStream;
    stdout: NodeJS.ReadableStream;
    kill(): void;
    on(ev: "exit", fn: () => void): void;
};
export type Exec = (argv: readonly string[], input?: string, timeoutMs?: number) => Promise<{
    code: number;
    stdout: string;
    stderr: string;
}>;
/** Runs the Docker-compatible CLI without a shell: arguments are an array, never a string. `input` goes to its stdin. */
export declare const cliExec: (bin?: string) => Exec;
/**
 * D34: a container is ours only if it carries this label with our workspace id. Names can collide with
 * other software on the same machine (another product's `orcie-*` containers), so no call ever selects a
 * container by name prefix, and every call on a single container checks the label first.
 */
export declare const WORKSPACE_LABEL = "com.automapal.orcie.workspace";
export declare const containerName: (workspaceId: string, agentId: string) => string;
/** Set on an agent container that has its browser socket mounted, so turning the browser on or off recreates it. */
export declare const BROWSER_LABEL = "com.automapal.orcie.browser";
export declare function createDockerRuntime(opts: {
    workspaceId: string;
    exec?: Exec;
    spawn?: Spawn;
}): ContainerRuntime;
