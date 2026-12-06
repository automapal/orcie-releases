import { type VaultEntryView } from "@orcie/contract";
import type { AgentRow, AuditLog, Clock, ToolContext } from "../ports.js";
import type { VaultStore } from "../adapters/sqlite-vault.js";
export type CodeHostRefusal = "hr" | "not_container" | "sudo";
/** Whether this agent may ever be given a code-host credential; the reason when not. */
export declare function codeHostEligibility(agent: AgentRow, o: {
    containerProviders: ReadonlySet<string>;
    sudo?: (agent: AgentRow) => boolean;
}): {
    ok: true;
} | {
    ok: false;
    reason: CodeHostRefusal;
};
/** Whether the entry's grants reach this agent: "id", "prefix", or undefined (not granted, or excluded). */
export declare function codeHostGrant(e: VaultEntryView, agent: Pick<AgentRow, "id" | "name">): "id" | "prefix" | undefined;
/** The one entry for this agent among one host's entries; "ambiguous" when two match at the same level. */
export declare function pickCodeHostEntry(entries: readonly VaultEntryView[], agent: Pick<AgentRow, "id" | "name">): VaultEntryView | "ambiguous" | undefined;
export interface CodeHostCredential {
    readonly username: string;
    readonly password: string;
}
export interface CodeHost {
    /** The credential for git in this turn's container, or undefined (git's authentication then fails). Audited either way. */
    credential(ctx: ToolContext, host: unknown): CodeHostCredential | undefined;
    /** For the grant route: whether an agent may be named in a code-host grant. */
    eligible(agent: AgentRow): {
        ok: true;
    } | {
        ok: false;
        reason: CodeHostRefusal;
    };
}
export declare function createCodeHost(o: {
    /** VAULT_ENABLED: off, nothing is handed out. */
    enabled: boolean;
    vault: () => VaultStore | undefined;
    agent: (id: string) => AgentRow | undefined;
    /** Providers whose turns run in an agent container (D66). */
    containerProviders: ReadonlySet<string>;
    /** Agents with sudo in their container, once that setting exists: never given the credential. */
    sudo?: (agent: AgentRow) => boolean;
    audit: AuditLog;
    clock: Clock;
}): CodeHost;
