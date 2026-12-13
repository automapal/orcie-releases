/** The image label naming the build an image came from (setup and `up` set it; see cli/ops.ts). */
export const IMAGE_BUILD_LABEL = "com.automapal.orcie.version";
import { RELAXED_BROWSER_PROVIDERS } from "./relaxed.js";
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
/** A disk-size change refused because another one for the same agent is still running. */
export class DiskBusy extends Error {
}
/**
 * Per-agent container lifecycle: its storage folder, its own token (issued once, spec 02.5), and the image of its provider (P1).
 * No provider credential enters any container (D46): the env is the agent's own token and the service port, nothing else.
 */
export function createAgentContainers(opts) {
    const disksDir = join(opts.dataDir, "disks");
    const diskOf = (gb) => (opts.disks ? { disk: { dir: disksDir, gb } } : {});
    let diskSizeFor = () => undefined;
    /** Agents whose disk is being resized: ensure waits on the promise, and a second resize is refused (DiskBusy). */
    const shrinking = new Map();
    const dataGbOf = (agentId) => diskSizeFor(agentId) ?? opts.disks?.dataGb ?? 0;
    const current = new Set(); // images already found to match this build; a rebuild means a server restart (up)
    const requireBuild = async (image) => {
        if (!opts.build || current.has(image) || !opts.runtime.imageLabel)
            return;
        const got = await opts.runtime.imageLabel(image, IMAGE_BUILD_LABEL);
        if (got !== opts.build)
            throw new Error(`the agent image ${image.slice(0, 80)} is not from this Orcie; run \`orcie setup\``);
        current.add(image);
    };
    const token = (agentId) => opts.credentials.get("agent", agentId);
    let limitsFor = () => undefined;
    let browserFor = () => false;
    let sudoFor = () => false;
    let relaxedOn = () => false;
    // Claude always; in D102 relaxed mode also the providers whose runner can drive the browser.
    const providerBrowser = (providerId) => providerId === "claude" || (relaxedOn() && RELAXED_BROWSER_PROVIDERS.includes(providerId));
    let browserOffFor;
    let providerFor = () => undefined;
    const imageFor = (providerId) => {
        if (providerId === "claude" || providerId === "openrouter")
            return opts.image; // D112: OpenRouter agents run Claude Code
        const img = opts.images?.[providerId];
        if (!img)
            throw new Error(`no agent image for provider ${providerId.slice(0, 40)}`);
        return img;
    };
    const api = {
        token,
        useLimits(fn) { limitsFor = fn; },
        useSudo(fn) { sudoFor = fn; },
        useRelaxed(fn) { relaxedOn = fn; },
        useKnown(fn) { opts.knownAgents?.(fn); },
        useDiskSize(fn) { diskSizeFor = fn; },
        diskInfo(agentId) {
            if (!opts.disks)
                return undefined;
            const browserOn = !!opts.browser && providerBrowser(providerFor(agentId) ?? "claude") && browserFor(agentId);
            return { diskGb: dataGbOf(agentId), ...(browserOn ? { browserDiskGb: opts.disks.browserGb } : {}) };
        },
        async diskUsedGb(agentId) {
            if (!opts.disks)
                return undefined;
            try {
                if ((await opts.runtime.inspect(agentId)).state !== "running")
                    return undefined;
                const r = await opts.runtime.exec(agentId, ["df", "-Pk", "/data"]);
                const used = Number(r.stdout.trim().split("\n").pop()?.split(/\s+/)[2]);
                return r.code === 0 && Number.isFinite(used) ? Math.round((used / 1024 / 1024) * 10) / 10 : undefined;
            }
            catch {
                return undefined;
            }
        },
        resizeDisk(agentId, gb, saved) {
            // QA (1314592): one resize per agent at a time, and the lock is taken before the first await, so a turn whose start
            // comes after the caller's idle check waits in ensure instead of slipping in before the container is removed.
            if (!opts.disks || !opts.runtime.resizeDisk)
                return Promise.reject(new Error("the disk limit is off"));
            if (shrinking.has(agentId))
                return Promise.reject(new DiskBusy("a disk change for this agent is already running"));
            let open;
            shrinking.set(agentId, new Promise((r) => { open = r; }));
            const user = opts.user ?? "1000:1000", image = imageFor(providerFor(agentId) ?? "claude");
            const unlock = () => { shrinking.delete(agentId); open(); };
            return (async () => {
                let had = false;
                try {
                    if (gb >= dataGbOf(agentId)) {
                        await opts.runtime.resizeDisk(agentId, disksDir, gb, user, image);
                        saved();
                        return;
                    }
                    had = (await opts.runtime.inspect(agentId)).state !== "missing";
                    await opts.runtime.remove(agentId); // storage stays; the disk can only shrink unmounted
                    await opts.runtime.resizeDisk(agentId, disksDir, gb, user, image);
                    saved();
                }
                finally {
                    unlock();
                    if (had)
                        await api.ensure(agentId);
                }
            })();
        },
        useBrowser(fn) { browserFor = fn; },
        useBrowserOff(fn) { browserOffFor = fn; },
        useProvider(fn) { providerFor = fn; },
        canRun: (providerId) => providerId === "claude" || providerId === "openrouter" || !!opts.images?.[providerId],
        async startBrowser(agentId) {
            const providerId = providerFor(agentId) ?? "claude";
            if (!opts.browser || !providerBrowser(providerId) || !browserFor(agentId))
                throw new Error("this agent has no browser");
            if (!opts.runtime.startBrowser)
                throw new Error("this runtime has no browser");
            await requireBuild(opts.browser.image);
            const storageDir = join(opts.dataDir, "browser", agentId);
            mkdirSync(storageDir, { recursive: true, mode: 0o700 });
            await opts.runtime.startBrowser({ agentId, image: opts.browser.image, seccompProfile: opts.browser.seccompProfile, storageDir, cpus: limitsFor(agentId)?.cpus ?? opts.cpus ?? 1, ...(opts.user ? { user: opts.user } : {}), ...diskOf(opts.disks?.browserGb ?? 0) });
        },
        async removeBrowser(agentId) { await opts.runtime.removeBrowser?.(agentId); },
        hasBrowser: (agentId) => !!opts.browser && providerBrowser(providerFor(agentId) ?? "claude"),
        async freeMemoryMb() { try {
            return await opts.runtime.freeMemoryMb?.();
        }
        catch {
            return undefined;
        } },
        async stopBrowser(agentId) { try {
            await opts.runtime.stopBrowser?.(agentId);
        }
        catch (e) {
            console.error("browser stop failed:", e instanceof Error ? e.message : "unknown error");
        } },
        async browserLive(agentId) { return opts.runtime.browserLive?.(agentId); },
        async inspectBrowser(agentId) { try {
            return await opts.runtime.inspectBrowser?.(agentId);
        }
        catch {
            return undefined;
        } },
        async browserControl(agentId, command, timeoutMs) { return opts.runtime.browserControl?.(agentId, command, timeoutMs); },
        async egressHold(agentId, hosts) { return opts.runtime.egressHold ? opts.runtime.egressHold(agentId, hosts).catch(() => false) : true; },
        storageDir: (agentId) => join(opts.dataDir, "agents", agentId),
        async archive(agentId, outDir, name) {
            if (!opts.disks || !opts.runtime.archiveDisk)
                return false;
            return opts.runtime.archiveDisk(agentId, disksDir, outDir, name, opts.user ?? "1000:1000", imageFor(providerFor(agentId) ?? "claude"));
        },
        async recreate(agentId) {
            await opts.runtime.remove(agentId);
            return api.ensure(agentId);
        },
        async halt(agentId) {
            // Resolves only once the container is confirmed not running; a stop that fails on a live container throws (QA, 6a841b5).
            try {
                await opts.runtime.stop(agentId);
            }
            catch (e) {
                if ((await opts.runtime.inspect(agentId)).state === "running")
                    throw e;
            }
            if ((await opts.runtime.inspect(agentId)).state === "running")
                throw new Error("the agent's container is still running");
        },
        async engine() { try {
            return await opts.runtime.engine?.();
        }
        catch {
            return undefined;
        } },
        async setLimits(agentId, l) {
            if ((await opts.runtime.inspect(agentId)).state === "missing")
                return;
            await opts.runtime.setLimits(agentId, l);
        },
        async retire(agentId) {
            await opts.runtime.remove(agentId);
            opts.credentials.remove("agent", agentId);
            // Its disks are detached (the image files stay, as its folder always did).
            if (opts.disks && opts.runtime.releaseDisks) {
                try {
                    await opts.runtime.releaseDisks(agentId, disksDir, { data: imageFor(providerFor(agentId) ?? "claude"), ...(opts.browser ? { browser: opts.browser.image } : {}) });
                }
                catch (e) {
                    console.error("disk release failed:", e instanceof Error ? e.message : "unknown error");
                }
            }
        },
        async ensure(agentId) {
            await shrinking.get(agentId);
            const providerId = providerFor(agentId) ?? "claude";
            // Refused before anything is made: the provider must be signed in, and have an image (fails closed, never another one's).
            if (!opts.credentials.get("provider", providerId))
                throw new Error(`${providerId.slice(0, 40)} is not signed in`);
            const image = imageFor(providerId);
            await requireBuild(image);
            let t = token(agentId);
            if (!t) {
                t = randomBytes(32).toString("hex");
                opts.credentials.put("agent", agentId, t);
            }
            const storageDir = join(opts.dataDir, "agents", agentId);
            mkdirSync(storageDir, { recursive: true, mode: 0o700 });
            // The browser's storage is its own folder, outside the agent's: the agent's container never has the path (B2).
            const browserDir = join(opts.dataDir, "browser", agentId);
            // The browser sidecar is a Claude agent's only, and in D102 relaxed mode a Codex agent's too.
            let browser = opts.browser && providerBrowser(providerId) && browserFor(agentId) ? (mkdirSync(browserDir, { recursive: true, mode: 0o700 }), { ...opts.browser, storageDir: browserDir, ...diskOf(opts.disks?.browserGb ?? 0) }) : undefined;
            // A browser image from another build is refused, but only the browser: the agent starts and answers without it (its
            // own start refuses the image too, so the owner sees the browser as off) until `orcie setup` rebuilds it. On the owner's
            // 0.0.69 an old browser image stopped every agent from answering.
            if (browser) {
                try {
                    await requireBuild(browser.image);
                }
                catch (e) {
                    console.error("browser left off:", e instanceof Error ? e.message : "unknown error");
                    browser = undefined;
                }
            }
            const info = await opts.runtime.ensure({
                ...(browser ? { browser } : {}),
                agentId, image, storageDir, env: { AGENT_TOKEN: t, AGENT_PORT: "7000" },
                ...(limitsFor(agentId) ?? { cpus: opts.cpus ?? 1, memoryMb: opts.memoryMb ?? 2048 }), servicePort: 7000,
                ...(opts.user ? { user: opts.user } : {}),
                ...diskOf(dataGbOf(agentId)),
                ...(sudoFor(agentId) ? { sudo: true } : {}),
            });
            // D62: the sidecar starts per turn (browser-sidecars.ts), so a start here no longer says anything about the browser.
            if (browser && info.browserOff)
                browserOffFor?.(agentId, info.browserOff);
            return info;
        },
    };
    return api;
}
