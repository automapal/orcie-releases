import { createRequire as __orcieCreateRequire } from "node:module"; const require = __orcieCreateRequire(import.meta.url);

// packages/server/src/cli/update-npm.ts
import { execFile, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname as dirname2, join as join2 } from "node:path";

// packages/server/src/cli/update.ts
import { basename, dirname, join } from "node:path";
var VERSION = /^(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})$/;
var validVersion = (v) => typeof v === "string" && VERSION.test(v);
var CHECK_EVERY_MS = 24 * 36e5;
var cacheFile = (dataDir2) => join(dataDir2, "update-check.json");
function parseCache(text) {
  try {
    const j = JSON.parse(text ?? "");
    if (typeof j.checkedAt === "number" && Number.isFinite(j.checkedAt) && validVersion(j.latest)) return { checkedAt: j.checkedAt, latest: j.latest };
  } catch {
  }
  return void 0;
}

// packages/server/src/cli/update-npm.ts
function npmCommand(execPath = process.execPath, platform = process.platform, exists = existsSync) {
  if (platform === "win32") {
    const local2 = join2(dirname2(execPath), "npm.cmd");
    return { cmd: exists(local2) ? `"${local2}"` : "npm.cmd", shell: true };
  }
  const local = join2(dirname2(execPath), "npm");
  return { cmd: exists(local) ? local : "npm", shell: false };
}
function npmLatest(timeoutMs = 15e3) {
  const { cmd, shell } = npmCommand();
  return new Promise((done) => {
    execFile(cmd, ["view", "orcie@latest", "version", "--json"], { shell, timeout: timeoutMs, maxBuffer: 64 * 1024, windowsHide: true }, (err, stdout) => {
      if (err) return done(void 0);
      try {
        const v = JSON.parse(String(stdout));
        done(validVersion(v) ? v : void 0);
      } catch {
        done(void 0);
      }
    });
  });
}
function readCacheText(dataDir2) {
  try {
    return readFileSync(cacheFile(dataDir2), "utf8");
  } catch {
    return void 0;
  }
}
function writeCache(dataDir2, c) {
  try {
    mkdirSync(dataDir2, { recursive: true });
    const tmp = `${cacheFile(dataDir2)}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(c), { mode: 384 });
    renameSync(tmp, cacheFile(dataDir2));
  } catch {
  }
}

// packages/server/src/cli/update-check.ts
var dataDir = process.argv[2];
if (dataDir) {
  const latest = await npmLatest();
  const prior = parseCache(readCacheText(dataDir));
  const value = latest ?? prior?.latest;
  if (value) writeCache(dataDir, { checkedAt: Date.now(), latest: value });
}
//# sourceMappingURL=update-check.js.map
