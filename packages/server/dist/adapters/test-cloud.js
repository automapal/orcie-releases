// C0: a stand-in for the Automapal cloud's signing side, for tests and ORCIE_TEST_LOGIN=1 only. It makes a root key, signing
// keys, root-signed key lists and sign-in assertions in exactly the form the real cloud sends, so the instance runs the same
// checks (domain/cloud-signin.ts) with no cloud.
import { createPublicKey, generateKeyPairSync, randomBytes, sign, verify } from "node:crypto";
import { checkName, NAME_STATEMENT_TTL_S, NAME_STATEMENT_TYP } from "@orcie/contract";
import { CLOUD_ISSUER, KEY_LIST_MIN_VERSION } from "../domain/cloud-signin.js";
import { GOOGLE_CLIENT_ID, verifyGoogleIdToken } from "../domain/google-idtoken.js";
const b64u = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
const rawX = (k) => k.export({ format: "jwk" }).x;
export function jws(typ, payload, key, kid, extraHeader = {}) {
    const head = b64u({ alg: "EdDSA", typ, ...(kid ? { kid } : {}), ...extraHeader });
    const body = b64u(payload);
    return `${head}.${body}.${sign(null, Buffer.from(`${head}.${body}`), key).toString("base64url")}`;
}
export function createTestCloud(nowS) {
    const root = generateKeyPairSync("ed25519");
    const signing = new Map();
    const addKey = (kid = randomBytes(6).toString("base64url")) => { const k = generateKeyPairSync("ed25519"); signing.set(kid, { priv: k.privateKey, pub: k.publicKey }); return kid; };
    let version = KEY_LIST_MIN_VERSION; // as tools/cloud-root.mjs numbers them: never below the release's minimum
    const first = addKey();
    return {
        rootPublic: root.publicKey,
        rootX: rawX(root.publicKey),
        addKey,
        dropKey: (kid) => signing.delete(kid),
        firstKid: first,
        /** A root-signed list of the current keys, each valid `lifeS` (default 7 days); a new version each call unless given (`version` is added to KEY_LIST_MIN_VERSION, so 1 is the first acceptable one). */
        keyList(o = {}) {
            const iat = nowS();
            const v = o.version !== undefined ? KEY_LIST_MIN_VERSION + o.version : ++version;
            const keys = o.keys ?? [...signing].map(([kid, k]) => ({ kid, x: rawX(k.pub), exp: iat + (o.lifeS ?? 7 * 24 * 3600) }));
            return { version: v, token: jws("orcie-keys+jwt", { iss: CLOUD_ISSUER, version: v, iat, keys }, root.privateKey) };
        },
        /** An assertion for this instance, as the cloud's code exchange returns it. `over` replaces any claim. */
        assertion(p) {
            const kid = p.kid ?? first;
            const k = signing.get(kid);
            if (!k)
                throw new Error("no such key");
            const iat = nowS();
            return jws("orcie-signin+jwt", {
                iss: CLOUD_ISSUER, aud: p.instanceId, purpose: p.purpose, nonce: p.nonce, jti: randomBytes(18).toString("base64url"),
                iat, nbf: iat, exp: iat + 120, sub: p.sub, email: p.email, email_verified: true, name: p.name ?? p.email.split("@")[0], ...p.over,
            }, k.priv, kid, p.header);
        },
        /** D101: a name statement, as `GET /api/v1/names/{name}/statement` returns it. `over` replaces any claim. */
        statement(p) {
            const kid = p.kid ?? first;
            const k = signing.get(kid);
            if (!k)
                throw new Error("no such key");
            const iat = nowS();
            return jws(p.typ ?? NAME_STATEMENT_TYP, { iss: CLOUD_ISSUER, name: p.name, instance_id: p.instanceId, public_key: p.publicKey, iat, exp: iat + NAME_STATEMENT_TTL_S, ...p.over }, k.priv, kid);
        },
    };
}
export const newInProcessCloudKeep = () => ({ instances: new Map(), names: new Map() });
export function createInProcessCloud(nowS, keep) {
    const cloud = createTestCloud(nowS);
    const codes = new Map();
    const requests = new Map();
    // D94: Google's stand-in. ID tokens are RS256 with this key, as Google signs them; the instance gets the key through `googleKeys`.
    const google = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const googleKid = randomBytes(8).toString("hex");
    const googleKeys = {
        check: async (token, c) => verifyGoogleIdToken(token, { keys: new Map([[googleKid, google.publicKey]]), clientId: c.clientId, nonce: c.nonce, nowS: c.nowS }),
        fetches: () => 0,
    };
    const idToken = (claims) => {
        const head = b64u({ alg: "RS256", kid: googleKid, typ: "JWT" }), body = b64u(claims);
        return `${head}.${body}.${sign("RSA-SHA256", Buffer.from(`${head}.${body}`), google.privateKey).toString("base64url")}`;
    };
    const instances = keep?.instances ?? new Map(); // instance id -> raw public key, once registered
    const names = keep?.names ?? new Map(); // by instance id
    const nameRequests = new Map();
    const nonces = new Set();
    const state = { holdNames: false, failDelete: false, oldCloud: false };
    const base = "https://cloud.test.invalid";
    let list; // signed once: the same list again is accepted, a re-signed one of the same version is not
    const fetchFn = (async (url, init) => {
        const u = new URL(String(url));
        if (u.pathname === "/api/v1/keys" && (init?.method ?? "GET") === "GET")
            return new Response((list ??= cloud.keyList({ version: 1 }).token), { status: 200 });
        if (u.pathname === "/api/v1/signin/exchange" && init?.method === "POST") {
            let b;
            try {
                b = JSON.parse(String(init.body));
            }
            catch {
                return new Response("", { status: 400 });
            }
            const c = typeof b.code === "string" ? codes.get(b.code) : undefined;
            if (typeof b.code === "string")
                codes.delete(b.code);
            // As the cloud does: the code's own instance, the nonce /signin was given, and an iat within 30 s.
            if (!c || c.exp < nowS() || b.nonce !== c.nonce || b.instance_id !== c.instanceId || typeof b.iat !== "number" || Math.abs(b.iat - nowS()) > 30)
                return new Response("", { status: 400 });
            return Response.json({ assertion: c.assertion, ...(c.idToken ? { id_token: c.idToken } : {}) });
        }
        // Registration: the owner's approval is taken as given; the key proof is checked as the cloud does.
        if (u.pathname === "/api/v1/instances" && init?.method === "POST") {
            let b = {};
            try {
                b = JSON.parse(String(init.body));
                state.lastRegister = b;
            }
            catch { /* below */ }
            const pk = b["public_key"];
            if (typeof pk !== "string")
                return new Response("", { status: 400 });
            const id = randomBytes(9).toString("base64url"), challenge = randomBytes(32).toString("base64url");
            // D84/D94: a signed register (as the cloud checks it: the instance key over the label and fields, iat within 5 minutes).
            if (b["sig"] !== undefined) {
                const { name, nonce, iat, sig } = b;
                if (typeof name !== "string" || checkName(name) !== "ok" || typeof nonce !== "string" || nonce.length !== 43 || typeof iat !== "number" || Math.abs(iat - nowS()) > 300 || typeof sig !== "string")
                    return Response.json({ error: "malformed" }, { status: 400 });
                const key = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: pk }, format: "jwk" });
                if (!verify(null, Buffer.from(`orcie-d84-register\n${pk}\n${name}\n${nonce}\n${iat}`), key, Buffer.from(sig, "base64url")))
                    return Response.json({ error: "bad_request" }, { status: 400 });
                requests.set(id, { pk, challenge, d94: { name, nonce } });
                return Response.json({ request_id: id, challenge, user_code: "BCDF-GHJK", link_url: `${base}/link`, approve_url: `${base}/approve?t=${randomBytes(32).toString("base64url")}`, expires_in: 600, interval: 5 });
            }
            requests.set(id, { pk, challenge });
            return Response.json({ request_id: id, challenge, approve_url: `${base}/approve/${id}` });
        }
        const m = /^\/api\/v1\/instances\/([A-Za-z0-9_-]+)\/complete$/.exec(u.pathname);
        if (m && init?.method === "POST") {
            const r = requests.get(m[1]);
            let sig;
            try {
                sig = JSON.parse(String(init.body)).signature;
            }
            catch {
                sig = undefined;
            }
            if (!r || typeof sig !== "string")
                return new Response("", { status: 400 });
            const key = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: r.pk }, format: "jwk" });
            if (!verify(null, Buffer.from(`orcie-c0-register\n${r.challenge}`), key, Buffer.from(sig, "base64url")))
                return new Response("", { status: 403 });
            if (r.d94) {
                if (r.d94.taken) {
                    requests.delete(m[1]);
                    return Response.json({ error: "name_taken" }, { status: 409 });
                }
                if (!r.d94.idToken)
                    return Response.json({ status: "waiting" }, { status: 202 });
                requests.delete(m[1]);
                instances.set("inst_test", r.pk);
                // As the real cloud: approving the Connect writes no `names` row. The instance claims the name next (D84 first-name
                // auto-approve); until then the relay doesn't know it.
                return Response.json({ instance_id: "inst_test", name: r.d94.name, id_token: r.d94.idToken });
            }
            requests.delete(m[1]);
            instances.set("inst_test", r.pk);
            return Response.json({ instance_id: "inst_test" });
        }
        // C1 names, checked as the cloud does (the instance key over orcie-c1-claim\n + body, iat within 30 s, each nonce once);
        // the owner's approval is taken as given unless `holdNames` is set.
        const signedBody = () => {
            const raw = String(init?.body ?? "");
            let b;
            try {
                b = JSON.parse(raw);
            }
            catch {
                return undefined;
            }
            const pk = typeof b["instance_id"] === "string" ? instances.get(b["instance_id"]) : undefined;
            const sig = new Headers(init?.headers).get("orcie-instance-signature") ?? "";
            if (!pk || typeof b["iat"] !== "number" || Math.abs(b["iat"] - nowS()) > 30 || typeof b["nonce"] !== "string" || nonces.has(b["nonce"]))
                return undefined;
            if (!verify(null, Buffer.from(`orcie-c1-claim\n${raw}`), createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: pk }, format: "jwk" }), Buffer.from(sig, "base64url")))
                return undefined;
            nonces.add(b["nonce"]);
            return b;
        };
        // D94: the Connect screen's check, answered as the cloud does (taken, reserved or invalid; this instance's own name is free).
        if (u.pathname === "/api/v1/name-check" && (init?.method ?? "GET") === "GET") {
            if (keep?.nameCheckDelayMs)
                await new Promise((r) => setTimeout(r, keep.nameCheckDelayMs));
            const name = u.searchParams.get("name") ?? "", key = u.searchParams.get("key") ?? "";
            const c = checkName(name);
            if (c !== "ok")
                return Response.json({ name, available: false, reason: c === "name_reserved" ? "reserved" : "invalid" });
            const owner = [...names].find(([, v]) => v.name === name);
            if (owner && instances.get(owner[0]) !== key)
                return Response.json({ name, available: false, reason: "taken" });
            return Response.json({ name, available: true });
        }
        if (u.pathname === "/api/v1/names" && init?.method === "POST") {
            const b = signedBody();
            if (!b)
                return new Response("", { status: 404 });
            const name = String(b["name"]);
            const c = checkName(name);
            if (c !== "ok")
                return Response.json({ error: c }, { status: 400 });
            const owner = [...names].find(([, v]) => v.name === name);
            if (owner && owner[0] !== b["instance_id"])
                return Response.json({ error: "name_taken" }, { status: 409 });
            const id = randomBytes(16).toString("base64url");
            nameRequests.set(id, { instanceId: String(b["instance_id"]), name });
            return Response.json({ request_id: id, approve_url: `${base}/approve?request=${id}&purpose=name` });
        }
        // Disconnect: the same checks, over orcie-c1-delete\n; the instance and its name are gone, and every later call is a 404.
        if (u.pathname === "/api/v1/instances/delete" && init?.method === "POST") {
            if (state.oldCloud)
                return Response.json({ error: "not_found" }, { status: 404 });
            const raw = String(init.body ?? "");
            let b;
            try {
                b = JSON.parse(raw);
            }
            catch {
                return new Response("", { status: 404 });
            }
            const id = typeof b["instance_id"] === "string" ? b["instance_id"] : "";
            const pk = instances.get(id);
            if (!pk)
                return Response.json({ error: "unknown_instance" }, { status: 404 });
            const sig = new Headers(init.headers).get("orcie-instance-signature") ?? "";
            if (typeof b["iat"] !== "number" || Math.abs(b["iat"] - nowS()) > 300 || typeof b["nonce"] !== "string" || nonces.has(b["nonce"]))
                return new Response("", { status: 404 });
            if (!verify(null, Buffer.from(`orcie-c1-delete\n${raw}`), createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: pk }, format: "jwk" }), Buffer.from(sig, "base64url")))
                return new Response("", { status: 404 });
            nonces.add(b["nonce"]);
            if (state.failDelete)
                return new Response("", { status: 503 });
            instances.delete(id);
            names.delete(id);
            for (const [rid, r] of nameRequests)
                if (r.instanceId === id)
                    nameRequests.delete(rid);
            return Response.json({ deleted: true });
        }
        const nc = /^\/api\/v1\/names\/([A-Za-z0-9_-]{22})\/complete$/.exec(u.pathname);
        if (nc && init?.method === "POST") {
            const b = signedBody();
            const r = nameRequests.get(nc[1]);
            if (!b || !r || r.instanceId !== b["instance_id"] || b["request_id"] !== nc[1])
                return new Response("", { status: 404 });
            if (state.holdNames)
                return Response.json({ state: "waiting" }, { status: 202 });
            nameRequests.delete(nc[1]);
            const old = names.get(r.instanceId);
            names.set(r.instanceId, { name: r.name, revoked: false });
            return Response.json({ name: r.name, name_changed: !!old && old.name !== r.name });
        }
        return new Response("", { status: 404 });
    });
    return {
        cloud,
        base,
        fetch: fetchFn,
        names: {
            /** Claims wait (202) while set, as if the owner hadn't approved yet. */
            hold(on) { state.holdNames = on; },
            /** The cloud answers 503 to a signed delete (the instance and name stay), until turned off. */
            failDelete(on) { state.failDelete = on; },
            /** The cloud has no delete route yet: a plain 404, as the VM answers before the cloud part is deployed. */
            oldCloud(on) { state.oldCloud = on; },
            /** What the relay's lookup gets. */
            lookup(name) {
                for (const [id, v] of names)
                    if (v.name === name)
                        return { instanceId: id, publicKey: instances.get(id), revoked: v.revoked };
                return undefined;
            },
            /** Whether the cloud still holds this instance's registration (a delete it took removes it). */
            registered(instanceId) { return instances.has(instanceId); },
            revoke(name) { for (const v of names.values())
                if (v.name === name)
                    v.revoked = true; },
            /** Another instance already holds `name`, so a claim for it is refused as taken. */
            take(name) { names.set("inst_other", { name, revoked: false }); },
            /**
             * D94: the owner's Google sign-in for the Connect in flight: the cloud registers it at once and holds Google's ID token
             * (with the instance's nonce unless `over` replaces a claim). `taken`: the name went to someone else first.
             */
            approveConnect(p) {
                const r = [...requests.values()].reverse().find((x) => x.d94 && !x.d94.idToken && !x.d94.taken);
                if (!r?.d94)
                    return false;
                if (p.taken) {
                    r.d94.taken = true;
                    return true;
                }
                const t = nowS();
                r.d94.idToken = idToken({ iss: "https://accounts.google.com", aud: GOOGLE_CLIENT_ID, azp: GOOGLE_CLIENT_ID, sub: p.sub, email: p.email, email_verified: p.verified ?? true, nonce: r.d94.nonce, iat: t, exp: t + 3600, name: p.email.split("@")[0], ...p.over });
                return true;
            },
            /** The body of the last register request (what the instance sent the cloud). */
            lastRegister() { return state.lastRegister; },
        },
        googleKeys,
        /** `google`: also hand over Google's own ID token for that Google sub (D94), with the flow's nonce unless `over` replaces it. */
        authorize(p, google) {
            const code = randomBytes(18).toString("base64url");
            const t = nowS();
            const tok = google ? idToken({ iss: "https://accounts.google.com", aud: GOOGLE_CLIENT_ID, sub: google.sub, email: p.email, email_verified: true, nonce: p.nonce, iat: t, exp: t + 3600, ...google.over }) : undefined;
            codes.set(code, { assertion: cloud.assertion(p), exp: nowS() + 60, nonce: p.nonce, instanceId: p.instanceId, ...(tok ? { idToken: tok } : {}) });
            return code;
        },
    };
}
