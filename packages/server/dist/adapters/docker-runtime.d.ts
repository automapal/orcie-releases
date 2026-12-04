import type { ContainerRuntime } from "../ports.js";
export type Exec = (argv: readonly string[]) => Promise<{
    code: number;
    stdout: string;
    stderr: string;
}>;
/** Runs the Docker-compatible CLI without a shell: arguments are an array, never a string. */
export declare const cliExec: (bin?: string) => Exec;
/**
 * D34: a container is ours only if it carries this label with our workspace id. Names can collide with
 * other software on the same machine (another product's `orcie-*` containers), so no call ever selects a
 * container by name prefix, and every call on a single container checks the label first.
 */
export declare const WORKSPACE_LABEL = "com.automapal.orcie.workspace";
export declare const containerName: (workspaceId: string, agentId: string) => string;
export declare function createDockerRuntime(opts: {
    workspaceId: string;
    exec?: Exec;
}): ContainerRuntime;
