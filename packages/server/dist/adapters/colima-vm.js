// D75/D79: Orcie's own Colima profile ("orcie"), the VM all agents share on a Mac when setup started Colima. The server reads and
// resizes that profile only, never Colima's "default" or anyone else's. The commands are resolved once from Homebrew's folders
// (not the PATH) and run with execFile and fixed arguments, never a shell string on this machine.
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
export const COLIMA_PROFILE = "orcie";
/** Colima names a profile's Docker context `colima-<profile>`. */
export const COLIMA_CONTEXT = `colima-${COLIMA_PROFILE}`;
const BIN_DIRS = ["/opt/homebrew/bin", "/usr/local/bin"];
const GiB = 1024 ** 3;
const realExec = (bin, args, timeoutMs) => new Promise((res) => {
    execFile(bin, [...args], { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => {
        const code = err ? (typeof err.code === "number" ? err.code : 1) : 0;
        res({ code, stdout: String(stdout) });
    });
});
const kib = (text, key) => {
    const m = text.match(new RegExp(`^${key}:\\s+(\\d+)\\s*kB`, "m"));
    return m ? Number(m[1]) : undefined;
};
const round1 = (n) => Math.round(n * 10) / 10;
export function openColimaVm(o = {}) {
    const platform = o.platform ?? process.platform;
    const exec = o.exec ?? realExec;
    const exists = o.exists ?? existsSync;
    const restartMs = o.restartMs ?? 10 * 60_000;
    const colima = BIN_DIRS.map((d) => join(d, "colima")).find((p) => exists(p));
    const docker = BIN_DIRS.map((d) => join(d, "docker")).find((p) => exists(p)) ?? "docker";
    const profile = async () => {
        if (!colima)
            return undefined;
        const r = await exec(colima, ["list", "--json"], 15_000);
        if (r.code !== 0)
            return undefined;
        for (const line of r.stdout.split("\n")) {
            try {
                const p = JSON.parse(line);
                if (p.name !== COLIMA_PROFILE)
                    continue;
                const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
                return { ...(typeof p.status === "string" ? { status: p.status } : {}), ...pick("cpus", num(p.cpus)), ...pick("memory", num(p.memory)), ...pick("disk", num(p.disk)) };
            }
            catch { /* not a profile line */ }
        }
        return undefined;
    };
    return {
        async runtime() {
            if (platform === "linux")
                return "linux";
            if (platform !== "darwin" || !colima)
                return "docker-desktop";
            const ctx = await exec(docker, ["context", "show"], 10_000);
            if (ctx.code !== 0 || ctx.stdout.trim() !== COLIMA_CONTEXT)
                return "docker-desktop";
            return (await profile()) ? "colima" : "docker-desktop";
        },
        async read() {
            const p = await profile();
            if (!p || p.cpus === undefined || p.memory === undefined || p.disk === undefined)
                return undefined;
            const size = { cpus: p.cpus, memGiB: Math.round(p.memory / GiB), diskGiB: Math.round(p.disk / GiB) };
            let memUsedGiB, diskUsedGiB;
            if (colima && p.status === "Running") {
                const mem = await exec(colima, ["ssh", "--profile", COLIMA_PROFILE, "--", "cat", "/proc/meminfo"], 15_000);
                const total = kib(mem.stdout, "MemTotal"), avail = kib(mem.stdout, "MemAvailable");
                if (mem.code === 0 && total !== undefined && avail !== undefined)
                    memUsedGiB = round1((total - avail) / (1024 * 1024));
                const df = await exec(colima, ["ssh", "--profile", COLIMA_PROFILE, "--", "df", "-Pk", "/var/lib/docker"], 15_000);
                const row = df.stdout.trim().split("\n")[1]?.trim().split(/\s+/);
                if (df.code === 0 && row && /^\d+$/.test(row[2] ?? ""))
                    diskUsedGiB = round1(Number(row[2]) / (1024 * 1024));
            }
            return { size, ...pick("memUsedGiB", memUsedGiB), ...pick("diskUsedGiB", diskUsedGiB) };
        },
        async resize(size) {
            if (!colima)
                return { ok: false, reason: "Colima isn't installed" };
            const stop = await exec(colima, ["stop", COLIMA_PROFILE], restartMs);
            if (stop.code !== 0)
                return { ok: false, reason: "Orcie's engine didn't stop" };
            const start = await exec(colima, ["start", COLIMA_PROFILE, "--cpu", String(size.cpus), "--memory", String(size.memGiB), "--disk", String(size.diskGiB)], restartMs);
            if (start.code !== 0)
                return { ok: false, reason: "Orcie's engine didn't start again at the new size" };
            return { ok: true };
        },
        async containers() {
            const r = await exec(docker, ["ps", "--format", "{{.Names}}"], 15_000);
            return r.code === 0 ? r.stdout.split("\n").map((s) => s.trim()).filter(Boolean) : [];
        },
    };
}
function pick(k, v) {
    return (v === undefined ? {} : { [k]: v });
}
