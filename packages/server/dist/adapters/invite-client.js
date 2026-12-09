// D98: the instance's signed client for the cloud's invite mailbox. It builds no address or key of its own: `base` and `fetch` come
// from the instance's cloud options (or the test-only local cloud), the signer is the instance key. Every request carries the four
// headers from the shared `inviteRequestHeaders`, signed over `inviteRequestMessage`, so the cloud's verifier and this client cannot drift.
import { inviteRequestHeaders, inviteRequestMessage } from "@orcie/contract";
import { PairingError } from "../domain/pairing.js";
const CODES = new Set(["name_unknown", "self_invite", "already_open", "invite_blocked", "invite_ended", "rate_limited"]);
/**
 * Maps the cloud's refusal to the owner-facing codes; anything else, including a dead connection, is `cloud_unreachable`.
 * `rate_limited` ("too many invites today") is only the cloud's daily cap: body `rate_limited` and no `retry-after`. The per-address
 * limit (always with `retry-after`) and a full mailbox are 429s too, but they are the cloud being busy, not the owner's daily count.
 */
export function refusal(status, body, retryAfter = false) {
    const e = body && typeof body === "object" ? body.error : undefined;
    if (e === "rate_limited")
        return new PairingError(retryAfter ? "cloud_unreachable" : "rate_limited");
    if (typeof e === "string" && CODES.has(e))
        return new PairingError(e);
    if (e === "gone" || e === "not_found" || e === "out_of_order" || e === "invite_exists")
        return new PairingError("invite_ended"); // the cloud already has or has ended this invite
    return new PairingError("cloud_unreachable");
}
export function createInviteClient(o) {
    async function call(method, path, body) {
        const id = o.instanceId();
        if (!id)
            throw new PairingError("no_name");
        const raw = body === undefined ? new Uint8Array() : new TextEncoder().encode(JSON.stringify(body));
        const parts = { method, path, iat: o.nowS(), nonce: o.nonce(), body: raw };
        const sig = Buffer.from(o.sign(inviteRequestMessage(parts))).toString("base64url");
        let res;
        try {
            res = await o.fetch(o.base.replace(/\/+$/, "") + path, {
                method,
                signal: (o.signal ?? (() => AbortSignal.timeout(15_000)))(),
                headers: { ...inviteRequestHeaders(id, parts, sig), ...(body === undefined ? {} : { "content-type": "application/json" }) },
                ...(body === undefined ? {} : { body: Buffer.from(raw) }),
            });
        }
        catch {
            throw new PairingError("cloud_unreachable");
        }
        let json = undefined;
        try {
            json = await res.json();
        }
        catch { /* an empty or non-JSON answer */ }
        return { status: res.status, json, retryAfter: res.headers?.get?.("retry-after") != null };
    }
    const ok = (r) => { if (r.status < 200 || r.status >= 300)
        throw refusal(r.status, r.json, r.retryAfter); };
    return {
        async send(to, kind, inviteId, payload) {
            ok(await call("POST", "/api/v1/invites", { to, kind, inviteId, payload }));
        },
        async decline(inviteId) { ok(await call("POST", `/api/v1/invites/${inviteId}/decline`)); },
        async cancel(inviteId) { ok(await call("DELETE", `/api/v1/invites/${inviteId}`)); },
        async poll() {
            const r = await call("GET", "/api/v1/mailbox");
            ok(r);
            const b = r.json;
            const frames = Array.isArray(b?.frames) ? b.frames.filter((f) => !!f && typeof f === "object" && typeof f.id === "number" && typeof f.inviteId === "string" && typeof f.from === "string" && typeof f.kind === "string" && !!f.payload && typeof f.payload === "object") : [];
            const ended = Array.isArray(b?.ended) ? b.ended.filter((e) => typeof e === "string") : [];
            return { frames, ended };
        },
        /** Tells the cloud these frames were taken, so it drops them. Called only after the frames were handled. */
        async received(ids) { if (ids.length)
            ok(await call("POST", "/api/v1/mailbox/received", { ids })); },
    };
}
