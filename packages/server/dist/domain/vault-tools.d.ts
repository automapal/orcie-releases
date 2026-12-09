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
    call(ctx: ToolContext, name: "vault_fill", args: unknown): Promise<string>;
    call(ctx: ToolContext, name: "vault_list" | "vault_get" | "vault_fill", args: unknown): string | Promise<string>;
}
/** vault_fill's refusal codes (D67), the only thing the agent learns besides "filled". */
export declare const FILL_CODES: readonly ["origin_mismatch", "form_mismatch", "no_field", "owner_holds", "no_site", "no_browser", "page_scripted", "failed"];
export declare function createVaultTools(o: {
    enabled: boolean;
    vault: () => VaultStore | undefined;
    audit: AuditLog;
    clock: Clock;
    /** D67's own switch (VAULT_FILL_ENABLED). Absent: on (tests). Off: vault_fill is refused with "disabled" before anything is read. */
    fillEnabled?: boolean;
    /**
     * Whether the agent's provider asks the server before every call it runs itself (Claude's PreToolUse hook, the fake provider).
     * A provider that does not (Codex decides its exec in the container) could not be held to the egress rules: no vault for it.
     * Absent: every provider counts as asking (tests).
     */
    serverDecides?: (agentId: string) => boolean;
    /** D71: whether the agent has sudo in its container; such an agent gets no secret (vault_get and vault_fill: `vault_sudo`). */
    sudo?: (agentId: string) => boolean;
    /**
     * Called after a successful get, before the secret is returned: the D37 egress rules start here, and (D69) the agent's browser
     * sidecar is held. A throw or a rejection refuses the get: the secret is not returned.
     */
    onGet?: (ctx: ToolContext, held: Held) => void | Promise<void>;
    /** D67: the agent's browser sidecar puts a login into its open page (`fill` control command); undefined: no browser. */
    fill?: (agentId: string, cmd: {
        cmd: "fill";
        origin: string;
        account: string;
        secret: string;
    }) => Promise<Record<string, unknown> | undefined>;
    /**
     * D100: whether the agent's provider can have a browser (only Claude). False: vault_fill is refused no_browser before the
     * secret is read, even if a sidecar from before a provider switch is still running. Absent: true.
     */
    hasBrowser?: (agentId: string) => boolean;
}): VaultTools;
