// D98: the PairingStore the owner routes call. It joins the state machine (domain/pairing.ts), the signed mailbox client and the sqlite
// record. The machine is the only place invite state moves; the record keeps a copy of each row (never a code, nonce or key) so finished
// rows and pins survive a restart. Nothing in progress resumes: at start every unfinished row ends (incoming `failed`, with no decline
// sent; outgoing `failed`, or `not_accepted` once past its expiry, and the cloud is told with the sender's DELETE so the slot frees).
import { createHash } from "node:crypto";
import { InviteError } from "../ports.js";
import { createPairing, PairingError } from "../domain/pairing.js";
export const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const UNFINISHED_OUT = new Set(["waiting", "code"]);
const UNFINISHED_IN = new Set(["code", "confirming"]);
export const fingerprint = (key) => createHash("sha256").update(key).digest("hex");
const asInviteError = (e) => { throw e instanceof PairingError ? new InviteError(e.code) : e; };
export function createPairingStore(o) {
    const listeners = new Set();
    const first = new Map(); // when each row was first seen, for the record's createdAt
    let timer;
    let ticking = false;
    const sync = () => {
        for (const v of core.list()) {
            const at = new Date(o.now()).toISOString();
            if (!first.has(v.id))
                first.set(v.id, at);
            // No code, nonce or key is ever written: the record holds the view fields only.
            o.record.put({ id: v.id, direction: v.direction, peerName: v.name, state: v.state, expiresAt: v.expiresAt, createdAt: first.get(v.id), updatedAt: at });
        }
        for (const f of [...listeners])
            f();
    };
    const ports = {
        now: o.now, random: o.random, newId: o.newId, myName: o.myName, myKey: o.myKey, sign: o.sign, verify: o.verify, statement: o.statement,
        send: (to, kind, id, payload) => o.client.send(to, kind, id, payload),
        decline: (id) => o.client.decline(id),
        cancel: (id) => o.client.cancel(id),
        pin: (peer) => {
            if (o.peerConflict?.(peer))
                return false;
            const ok = o.record.pin(peer.name, fingerprint(peer.publicKey), new Date(o.now()));
            if (ok)
                o.onPinned?.(peer);
            return ok;
        },
        audit: o.audit,
        changed: sync,
    };
    const core = createPairing(ports);
    const fromRows = () => {
        const live = new Set(core.list().map((v) => v.id));
        return o.record.list().filter((r) => !live.has(r.id)).map((r) => ({ id: r.id, direction: r.direction, name: r.peerName, state: r.state, ...(r.expiresAt ? { expiresAt: r.expiresAt } : {}) }));
    };
    return {
        list: () => [...core.list(), ...fromRows()],
        start: (name) => core.start(name).then((v) => v, asInviteError),
        // The first statement is the core call: its state change happens before any await, so two presses cannot both send `confirm`.
        accept: (id) => core.accept(id).then((v) => v, asInviteError),
        decline: (id) => core.decline(id).catch(asInviteError),
        cancel: (id) => core.cancel(id).catch(asInviteError),
        onChange(f) { listeners.add(f); return () => { listeners.delete(f); }; },
        /** One poll: hand each frame to the machine in order, then tell the cloud which ones were taken. */
        async tick() {
            if (ticking)
                return;
            ticking = true;
            try {
                const box = await o.client.poll();
                const done = [];
                // A frame the machine could not judge (the cloud was busy or down when it checked a name) is not acknowledged, so the cloud
                // hands it over again next tick; the rest of that invite's frames wait behind it, other invites go on.
                const held = new Set();
                for (const f of box.frames) {
                    if (held.has(f.inviteId))
                        continue;
                    try {
                        await core.onFrame(f);
                        done.push(f.id);
                    }
                    catch {
                        held.add(f.inviteId);
                    }
                }
                core.ended(box.ended);
                await o.client.received(done);
            }
            catch { /* cloud unreachable or not linked: try again next tick */ }
            finally {
                ticking = false;
            }
        },
        run(ms) { if (!timer) {
            timer = setInterval(() => { void this.tick(); }, ms);
            timer.unref?.();
        } },
        stop() { if (timer) {
            clearInterval(timer);
            timer = undefined;
        } },
        async sweepOnStart() {
            const t = o.now();
            for (const r of o.record.list()) {
                const out = r.direction === "out";
                if (!(out ? UNFINISHED_OUT : UNFINISHED_IN).has(r.state))
                    continue;
                const to = out ? (r.expiresAt && Date.parse(r.expiresAt) <= t ? "not_accepted" : "failed") : "failed";
                o.record.setState(r.id, r.state, to, new Date(t));
                if (out)
                    await o.client.cancel(r.id).catch(() => { }); // frees the cloud's one-open-invite slot; never a decline for an incoming row
            }
        },
    };
}
