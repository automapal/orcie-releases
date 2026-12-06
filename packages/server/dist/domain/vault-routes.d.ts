import type { VaultEntryInput, VaultEntryPatch, VaultPrefixes } from "../adapters/sqlite-vault.js";
/** `site_required` (D69): the body is fine except that it has no sign-in site, or clears it. */
export type Parsed<T> = {
    ok: true;
    value: T;
} | {
    ok: false;
    code?: "site_required";
};
/**
 * A login address the egress rule can pin to (D37): https only, a host, and no user-info part, since
 * "https://login.example@evil.example/" would show one host and reach another. Port and path are allowed.
 */
export declare function vaultUrlOk(v: unknown): v is string;
/**
 * POST /api/vault: {service, account, secret, url} for a login. D69: the url (the sign-in site) is required: after a vault_get the
 * agent may reach only that host, so an entry without one could never be used. Missing or "": site_required; not an https URL:
 * bad_request. {kind: "code_host", service, host, secret, account?, access?} for a code-host token (D66): no url, the account
 * may be left out.
 */
export declare function parseVaultCreate(raw: unknown): Parsed<VaultEntryInput>;
/** PATCH /api/vault/:id: any of {account, secret, url, access}; access is for code-host entries. At least one field. D69: url "" (clearing the site) is site_required. */
export declare function parseVaultUpdate(raw: unknown): Parsed<VaultEntryPatch>;
/** PUT /api/vault/:id/grants: {agentIds, grantPrefixes?, excludePrefixes?}, the full lists (D66: prefixes for code-host entries). */
export declare function parseVaultGrants(raw: unknown): Parsed<{
    agentIds: string[];
} & VaultPrefixes>;
