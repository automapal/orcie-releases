import { createRequire as __orcieCreateRequire } from "node:module"; const require = __orcieCreateRequire(import.meta.url);

// packages/server/src/cli/login-start.ts
import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
var [dataDir, workspace] = process.argv.slice(2);
if (!dataDir || !workspace) {
  process.exitCode = 2;
} else {
  mkdirSync(dataDir, { recursive: true });
  const fd = openSync(join(dataDir, "watch.log"), "a", 384);
  const child = spawn(process.execPath, ["--no-warnings", join(dirname(fileURLToPath(import.meta.url)), "orcie.js"), "watch"], {
    detached: true,
    windowsHide: true,
    stdio: ["ignore", fd, fd],
    env: { ...process.env, ORCIE_DATA_DIR: dataDir, ORCIE_WORKSPACE: workspace }
  });
  child.unref();
  closeSync(fd);
}
//# sourceMappingURL=login-start.js.map
