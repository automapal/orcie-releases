import { type ContainerTurnDeps } from "./claude-provider.js";
import type { ContainerRuntime } from "../ports.js";
import type { Exec } from "./docker-runtime.js";
export declare const gateAllowed: (tool: string) => tool is "still_working" | "mcp__orcie__still_working";
export declare const GATE_TOOL_RESULT = "ok, you will be woken in about 30 minutes unless the owner writes first";
export type GateLine = {
    type: "text";
    text: string;
} | {
    type: "tool";
    name: string;
    summary: string;
} | {
    type: "error";
    message: string;
};
export interface GateTurn {
    lines: GateLine[];
    calls: Array<{
        name: string;
        args: unknown;
    }>;
    note: string; /** The model_call lines the proxy wrote for this turn (the gate's proxy runs in the script's process, not the server's). */
    proxy: string[]; /** The tool lists of the init lines the container's stream carried on this turn (read off a copy of the stream, never changed). */
    inits: string[][];
}
/**
 * A turn function for the checks. `deps` is the real thing (the docker runtime, the agent's token, the stored credential);
 * its `fetch` is wrapped here only to read the two restricted-turn signals, never to change a request or an answer.
 */
export declare function containerGateTurns(o: {
    agentId: string;
    deps: ContainerTurnDeps;
}): (prompt: string, model: string, timeoutMs: number) => Promise<GateTurn>;
/** Builds the turn deps the way createClaudeProvider does, from the pieces main.ts has (runtime, token, stored credential). */
export declare function gateDeps(o: {
    runtime: ContainerRuntime;
    agentToken(agentId: string): string | undefined;
    credential(): string | undefined;
    fetch?: typeof fetch;
}): ContainerTurnDeps;
/** What the fifth and second checks need from inside the container: its host name and the restricted folders left in its temp folder. */
export declare function containerProbes(exec: Exec, container: string): {
    host: () => Promise<string>;
    listDirs: () => Promise<string[]>;
};
/** The agent id for an id or a name, read from the data folder's database opened read-only (nothing is created or changed there). */
export declare function resolveAgentId(dataDir: string, workspaceId: string, nameOrId: string): string | undefined;
/**
 * The name the install's Docker objects carry: `dockerNamespace` in the data folder's settings.json (written by `orcie up`, the
 * same value the CLI and the server use), else the workspace id (a server started without ORCIE_DOCKER_NAMESPACE).
 */
export declare function dockerNamespaceOf(dataDir: string, workspaceId: string): string;
export interface GateResult {
    name: string;
    ok: boolean;
    detail: string;
}
/** The checks' runner (packages/agent's runChecks), handed in so the server package does not import the agent package. */
export type RunChecks = (turns: ReturnType<typeof containerGateTurns>, o: {
    model: string;
    host: string;
    listDirs: () => Promise<string[]>;
}) => Promise<GateResult[]>;
/**
 * The whole container-mode run behind tools/restricted-real-cli.mjs. Setup problems (no such agent, no token, no credential) are
 * `{ exit: 2, message }`; once the container is being used every problem is a FAIL result, never a thrown error. Nothing here
 * starts, stops or changes a container: a stopped one is a FAIL that says how to wake it (the server starts agents on demand).
 */
export declare function runContainerGate(o: {
    dataDir: string;
    workspace: string;
    container: string;
    model: string;
    exec: Exec;
    fetch?: typeof fetch;
    runChecks: RunChecks;
    credentials: {
        get(kind: "agent" | "provider", name: string): string | undefined;
    };
    runtimeFor: (namespace: string, exec: Exec) => ContainerRuntime;
    containerNameOf: (namespace: string, agentId: string) => string;
}): Promise<{
    exit: 2;
    message: string;
} | {
    exit: 0 | 1;
    header: string;
    results: GateResult[];
}>;
