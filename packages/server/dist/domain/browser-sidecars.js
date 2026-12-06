/** docker-runtime's WrongProfileError and BrowserStartFailedError, by their fixed code (the domain doesn't import an adapter). */
const offOf = (e) => {
    if (typeof e !== "object" || e === null)
        return undefined;
    const { code, removal } = e;
    if ((code !== "wrong_profile" && code !== "browser_start_failed") || (removal !== "removed" && removal !== "killed" && removal !== "kill_failed"))
        return undefined;
    return { code, removal };
};
export const BROWSER_MAX_DEFAULT = 10;
export const BROWSER_IDLE_MS_DEFAULT = 10 * 60_000;
export const BROWSER_READY_MS_DEFAULT = 20_000;
/** Memory counted per sidecar for the capacity rule (a Chromium uses roughly 300 to 700 MB). */
export const SIDECAR_MB = 1024;
export function createBrowserSidecars(d) {
    const max = d.max ?? BROWSER_MAX_DEFAULT, idleMs = d.idleMs ?? BROWSER_IDLE_MS_DEFAULT, readyMs = d.readyMs ?? BROWSER_READY_MS_DEFAULT;
    const all = new Map();
    const of = (id) => { let s = all.get(id); if (!s) {
        s = { running: false, leases: 0, lastUsed: d.clock.now().getTime() };
        all.set(id, s);
    } return s; };
    const set = (id, s, patch) => { const before = statusOf(s); Object.assign(s, patch); if (statusOf(s) !== before)
        d.onStatus?.(id); };
    const statusOf = (s) => s.off ?? (s.running ? "running" : "stopped");
    const isBusy = (id, s) => s.leases > 0 || s.starting !== undefined || (d.busy?.(id) ?? false);
    const removeNow = (id, s) => {
        if (s.removing)
            return s.removing;
        s.removing = (async () => {
            try {
                await d.port.removeBrowser(id);
            }
            catch (e) {
                console.error("browser sidecar removal failed:", e instanceof Error ? e.message : "unknown error");
            }
            set(id, s, { running: false });
        })().finally(() => { s.removing = undefined; });
        return s.removing;
    };
    /** Room for one more: evicts the longest-idle sidecar that isn't busy until there is, or says there is none. */
    const makeRoom = async (forId) => {
        for (;;) {
            const up = [...all].filter(([id, s]) => id !== forId && (s.running || s.starting));
            const free = await d.port.freeMemoryMb().catch(() => undefined);
            const fits = up.length < max && (free === undefined || free >= SIDECAR_MB * (up.length + 1));
            if (fits)
                return true;
            const idle = up.filter(([id, s]) => s.running && !isBusy(id, s)).sort((a, b) => a[1].lastUsed - b[1].lastUsed)[0];
            if (!idle)
                return false;
            await removeNow(idle[0], idle[1]);
        }
    };
    const ready = async (id) => {
        let timer;
        const late = new Promise((r) => { timer = setTimeout(() => r(undefined), readyMs); });
        try {
            const st = await Promise.race([d.port.browserControl(id, { cmd: "state" }, readyMs).catch(() => undefined), late]);
            return st !== undefined && st !== null;
        }
        finally {
            clearTimeout(timer);
        }
    };
    const start = (id, s) => {
        if (s.starting)
            return s.starting;
        s.starting = (async () => {
            if (s.removing)
                await s.removing;
            if (!await makeRoom(id)) {
                const first = !s.told;
                set(id, s, { off: "no_capacity", told: true });
                if (first)
                    d.onNoCapacity?.(id);
                return false;
            }
            try {
                await d.port.startBrowser(id);
            }
            catch (e) {
                const off = offOf(e);
                if (off) {
                    set(id, s, { running: false, off: off.code === "wrong_profile" ? "wrong_profile" : "start_failed" });
                    d.onOff?.(id, off);
                    return false;
                }
                set(id, s, { running: false, off: "start_failed" });
                console.error("browser sidecar start failed:", e instanceof Error ? e.message : "unknown error");
                return false;
            }
            if (!await ready(id)) {
                await d.port.removeBrowser(id).catch(() => undefined);
                set(id, s, { running: false, off: "start_failed" });
                d.onOff?.(id, { code: "browser_start_failed", removal: "removed" });
                return false;
            }
            set(id, s, { running: true, off: undefined, told: false, lastUsed: d.clock.now().getTime() });
            d.onOff?.(id, undefined);
            return true;
        })().finally(() => { s.starting = undefined; });
        return s.starting;
    };
    return {
        async lease(id) {
            const s = of(id);
            s.leases++;
            let released = false;
            const release = () => { if (released)
                return; released = true; s.leases--; s.lastUsed = d.clock.now().getTime(); };
            // wrong_profile stays for this server run (no retry on every turn); a restart starts with a fresh map.
            if (s.off === "wrong_profile")
                return { ok: false, release };
            if (s.running && !s.removing) {
                s.lastUsed = d.clock.now().getTime();
                return { ok: true, release };
            }
            const ok = await start(id, s);
            return { ok, release };
        },
        async sweep() {
            const now = d.clock.now().getTime();
            for (const [id, s] of all)
                if (s.running && !isBusy(id, s) && now - s.lastUsed >= idleMs)
                    await removeNow(id, s);
        },
        async remove(id) {
            const s = all.get(id);
            if (!s) {
                await d.port.removeBrowser(id).catch(() => undefined);
                return;
            }
            if (s.starting)
                await s.starting;
            await removeNow(id, s);
            set(id, s, { off: s.off === "no_capacity" ? undefined : s.off });
        },
        async reset(id) {
            const s = all.get(id);
            if (s?.starting)
                await s.starting;
            // Like remove(): with no state here (never started by this manager, or after a server restart) the port is still told,
            // so anything kept for the old sidecar (the server's thumbnails) goes too.
            if (s)
                await removeNow(id, s);
            else
                await d.port.removeBrowser(id).catch(() => undefined);
            all.delete(id);
            d.onStatus?.(id);
        },
        status: (id) => { const s = all.get(id); return s ? statusOf(s) : "stopped"; },
        running: () => [...all].filter(([, s]) => s.running).map(([id]) => id),
    };
}
