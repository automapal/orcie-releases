import { liveKeys, verifyKeyList, verifyNameStatement } from "../domain/cloud-signin.js";
import { PairingError } from "../domain/pairing.js";
const MAX = 8 * 1024;
export function createNameStatement(o) {
    const keys = () => {
        const h = o.keyList();
        if (!h)
            return undefined;
        const r = verifyKeyList(h.token, o.root, o.nowS());
        return r.ok ? liveKeys(r.value, o.nowS()) : undefined;
    };
    // 404: the cloud says no Orcie has that name (undefined). 429: asked too often (rate_limited). Anything else the cloud or the network
    // does wrong (5xx, a reset, a timeout) is cloud_unreachable. Only a real answer may read as "no such name".
    const fetchToken = async (name) => {
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(name))
            return undefined;
        let r;
        try {
            r = await o.fetch(`${o.base.replace(/\/+$/, "")}/api/v1/names/${name}/statement`, { method: "GET", redirect: "manual", signal: (o.signal ?? (() => AbortSignal.timeout(10_000)))(), headers: { accept: "application/jose" } });
        }
        catch {
            throw new PairingError("cloud_unreachable");
        }
        if (r.status !== 200) {
            await r.body?.cancel().catch(() => undefined);
            if (r.status === 404)
                return undefined;
            throw new PairingError("cloud_unreachable"); // 429 included: "rate_limited" is only the daily invite cap
        }
        try {
            const t = (await r.text()).trim();
            return t.length > 0 && t.length <= MAX ? t : undefined;
        }
        catch {
            throw new PairingError("cloud_unreachable");
        }
    };
    return async (name) => {
        const token = await fetchToken(name);
        if (!token)
            return undefined;
        const check = () => { const k = keys(); return k && k.length ? verifyNameStatement(token, { keys: k, name, nowS: o.nowS() }) : undefined; };
        let v = check();
        if (!v || !v.ok) {
            // A new signing key may have been published since the list was stored. If the refresh fails, or still leaves no live key list, the
            // statement cannot be judged at all: that is the cloud's trouble, never "no such name".
            try {
                await o.refreshKeys();
            }
            catch {
                throw new PairingError("cloud_unreachable");
            }
            if (!keys()?.length)
                throw new PairingError("cloud_unreachable");
            v = check();
        }
        if (!v || !v.ok)
            return undefined;
        const pk = Buffer.from(v.value.publicKey, "base64url");
        if (pk.length !== 32)
            return undefined;
        return { name: v.value.name, publicKey: pk, instanceId: v.value.instanceId };
    };
}
