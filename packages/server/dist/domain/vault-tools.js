import { httpsHost } from "./vault-egress.js";
export const VAULT_TOOLS = new Set(["vault_list", "vault_get"]);
/** The one refusal for a service that is not granted, does not exist, or is short: it never says which (vault.proto). */
export const VAULT_NOT_GRANTED = "no vault entry with that name is granted to you";
export const VAULT_OFF = "the vault is not available on this Orcie yet";
export const VAULT_TAINTED = "not available while handling untrusted input";
/** vault_fill's refusal codes (D67), the only thing the agent learns besides "filled". */
export const FILL_CODES = ["origin_mismatch", "form_mismatch", "no_field", "owner_holds", "no_site", "no_browser", "page_scripted", "failed"];
export function createVaultTools(o) {
    const record = (ctx, kind, detail) => o.audit.record({ kind, agentId: ctx.agentId, conversationId: ctx.conversationId, detail }, o.clock.now());
    const args0 = (v, keys) => {
        if (typeof v !== "object" || v === null || Array.isArray(v) || Object.keys(v).some((k) => !keys.includes(k)))
            throw new Error("bad arguments");
        return v;
    };
    /**
     * D67: the secret goes from here to the agent's browser sidecar and never into the turn, so this works in a tainted turn. Only
     * for Claude agents (serverDecides), like the other vault tools. The sidecar fills only a page whose origin is the entry's own, into a form that submits there too.
     */
    const fillCall = async (ctx, args) => {
        // Lead's ruling on QA's report: no vault tool for an agent off Claude, whatever its tool list says (its turn token is
        // readable inside its container, so the server is the guard). Before the vault is opened or the entry looked up.
        if (o.serverDecides && !o.serverDecides(ctx.agentId)) {
            record(ctx, "vault.off", "vault_fill: provider");
            throw new Error("the vault is not available to agents on this AI provider yet");
        }
        const v = o.vault();
        if (!v) {
            record(ctx, "vault.off", "vault_fill: vault closed");
            throw new Error(VAULT_OFF);
        }
        const a = args0(args, ["service"]);
        const e = typeof a["service"] === "string" ? v.grantedEntry(ctx.agentId, a["service"]) : undefined;
        if (!e || e.short) {
            record(ctx, "vault.fill", "refused not_granted");
            throw new Error(VAULT_NOT_GRANTED);
        }
        let origin = "";
        try {
            const u = new URL(e.url ?? "");
            if (u.protocol === "https:" || u.protocol === "http:")
                origin = u.origin;
        }
        catch { /* none */ }
        const done = (result) => record(ctx, "vault.fill", `${e.id} ${e.service} ${origin || "-"} ${result}`); // never the value
        if (!origin) {
            done("no_site");
            throw new Error("no_site: this entry has no sign-in site saved; ask the owner to add it");
        }
        if (!o.fill || o.hasBrowser?.(ctx.agentId) === false) {
            done("no_browser");
            throw new Error("no_browser: you have no browser");
        }
        const r = await o.fill(ctx.agentId, { cmd: "fill", origin, account: e.account, secret: v.secretFor(e.id) }).catch(() => undefined);
        if (r && r["filled"] === true) {
            done("filled");
            return JSON.stringify({ filled: true, password: r["password"] === true, account: r["account"] === true });
        }
        const code = typeof r?.["error"] === "string" && FILL_CODES.includes(r["error"]) ? r["error"] : r ? "failed" : "no_browser";
        done(code);
        throw new Error(code);
    };
    return {
        call: ((ctx, name, args) => {
            // The flag first: while it is off, nothing below runs, so grants and entries are never even looked at.
            if (!o.enabled) {
                record(ctx, "vault.off", name);
                throw new Error(VAULT_OFF);
            }
            if (name !== "vault_list" && o.sudo?.(ctx.agentId)) {
                record(ctx, "vault.refused", `${name}: vault_sudo`);
                throw new Error("vault_sudo: passwords are not available to an agent with sudo in its container; the owner can turn sudo off in Settings → Agents");
            }
            if (name === "vault_fill") {
                if (o.fillEnabled === false) {
                    record(ctx, "vault.fill", "disabled");
                    return Promise.reject(new Error("disabled"));
                }
                return fillCall(ctx, args);
            }
            // The gate (GATED) refuses a tainted call first and audits it tool.refused; this is the same refusal if the gate is ever bypassed.
            if (ctx.tainted && ctx.relaxed !== true) {
                record(ctx, "tool.refused", `${name}: tainted`);
                throw new Error(VAULT_TAINTED);
            }
            if (o.serverDecides && !o.serverDecides(ctx.agentId)) {
                record(ctx, "vault.off", `${name}: provider`);
                throw new Error("the vault is not available to agents on this AI provider yet");
            }
            const v = o.vault();
            if (!v) {
                record(ctx, "vault.off", `${name}: vault closed`);
                throw new Error(VAULT_OFF);
            }
            if (name === "vault_list") {
                args0(args, []);
                const entries = v.grantedTo(ctx.agentId).filter((e) => !e.short)
                    .map((e) => ({ service: e.service, account: e.account, ...(e.url ? { url: e.url } : {}) }));
                record(ctx, "vault.list", `${entries.length} entries`);
                return JSON.stringify({ entries });
            }
            const a = args0(args, ["service"]);
            const asked = a["service"];
            // grantedEntry searches only this agent's grants (exact name, then the plus-tag fallback); secretFor never runs without it.
            const e = typeof asked === "string" ? v.grantedEntry(ctx.agentId, asked) : undefined;
            if (!e || e.short) {
                record(ctx, "vault.get", "refused");
                throw new Error(VAULT_NOT_GRANTED);
            } // the asked name is the agent's text: not logged
            // No https sign-in site: after a get the turn may reach only the entry's host, so with none it could reach nothing and the
            // secret would be of no use. Refused before the secret is read, and the turn isn't held (owner's Gmail report, 0.0.78).
            const host = httpsHost(e.url);
            if (!host) {
                record(ctx, "vault.get", `${e.id} ${e.service} no_site`);
                throw new Error("no_site: this entry has no sign-in site; ask the owner to set its Site in Passwords");
            }
            const out = { service: e.service, account: e.account, secret: v.secretFor(e.id), ...(e.url ? { url: e.url } : {}) };
            const refused = (err) => {
                record(ctx, "vault.get", `${e.id} ${e.service} hold_failed`);
                throw new Error(err instanceof Error && /^refused: /.test(err.message) ? err.message.slice(0, 200) : "refused: the password could not be held to its site; try again");
            };
            const give = () => { record(ctx, "vault.get", `${e.id} ${e.service}`); return JSON.stringify(out); }; // never the value
            let pending;
            try {
                pending = o.onGet?.(ctx, { service: e.service, secret: out.secret, host });
            }
            catch (err) {
                return refused(err);
            } // before the secret leaves
            return pending instanceof Promise ? pending.then(give, refused) : give();
        }),
    };
}
