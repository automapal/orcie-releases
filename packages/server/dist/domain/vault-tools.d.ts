import type { AuditLog, Clock, ToolContext } from "../ports.js";
import type { VaultStore } from "../adapters/sqlite-vault.js";
import { type Held } from "./vault-egress.js";
export declare const VAULT_TOOLS: ReadonlySet<string>;
/** The one refusal for a service that is not granted, does not exist, or is short: it never says which (vault.proto). */
export declare const VAULT_NOT_GRANTED = "no vault entry with that name is granted to you";
export declare const VAULT_OFF = "the vault is not available on this Orcie yet";
export declare const VAULT_TAINTED = "not available while handling untrusted input";
export interface VaultTools {
    call(ctx: ToolContext, name: "vault_list" | "vault_get", args: unknown): string;
}
export declare function createVaultTools(o: {
    enabled: boolean;
    vault: () => VaultStore | undefined;
    audit: AuditLog;
    clock: Clock;
    /**
     * Whether the agent's provider asks the server before every call it runs itself (Claude's PreToolUse hook, the fake provider).
     * A provider that does not (Codex decides its exec in the container) could not be held to the egress rules: no vault for it.
     * Absent: every provider counts as asking (tests).
     */
    serverDecides?: (agentId: string) => boolean;
    /** Called after a successful get, before the secret is returned: the D37 egress rules start here. */
    onGet?: (ctx: ToolContext, held: Held) => void;
}): VaultTools;
