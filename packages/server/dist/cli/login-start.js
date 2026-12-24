import { createRequire as __orcieCreateRequire } from "node:module"; const require = __orcieCreateRequire(import.meta.url);

// packages/server/src/cli/login-start.ts
import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync } from "node:fs";
import { dirname as dirname2, join } from "node:path";
import { fileURLToPath } from "node:url";

// packages/server/src/cli/self-spawn.ts
import { createRequire } from "node:module";
import { basename, dirname } from "node:path";
function runningAsBinary() {
  try {
    return createRequire(import.meta.url)("node:sea").isSea();
  } catch {
    return false;
  }
}
function entryName(script) {
  const name = basename(script.replace(/\\/g, "/"), ".js");
  return basename(dirname(script.replace(/\\/g, "/"))) === "cli" ? `cli/${name}` : name;
}
function selfArgs(script, args = [], binary = runningAsBinary()) {
  return binary ? ["__entry", entryName(script), ...args] : ["--no-warnings", script, ...args];
}

// packages/server/src/cli/login-start.ts
var [dataDir, workspace] = process.argv.slice(2);
if (!dataDir || !workspace) {
  process.exitCode = 2;
} else {
  mkdirSync(dataDir, { recursive: true });
  const fd = openSync(join(dataDir, "watch.log"), "a", 384);
  const child = spawn(process.execPath, selfArgs(join(dirname2(fileURLToPath(import.meta.url)), "orcie.js"), ["watch"]), {
    detached: true,
    windowsHide: true,
    stdio: ["ignore", fd, fd],
    env: { ...process.env, ORCIE_DATA_DIR: dataDir, ORCIE_WORKSPACE: workspace }
  });
  child.unref();
  closeSync(fd);
}
//# sourceMappingURL=login-start.js.map
