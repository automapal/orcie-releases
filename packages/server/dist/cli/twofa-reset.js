import { createRequire as __orcieCreateRequire } from "node:module"; const require = __orcieCreateRequire(import.meta.url);

// packages/server/src/cli/twofa-reset.ts
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
var dataDir = resolve(process.env["ORCIE_DATA_DIR"] ?? ".data/local");
var saved = (() => {
  try {
    return String(JSON.parse(readFileSync(join(dataDir, "settings.json"), "utf8")).port ?? "");
  } catch {
    return "";
  }
})();
var port = process.env["ORCIE_PORT"] ?? (saved || "8088");
var token;
try {
  token = readFileSync(join(dataDir, "service-token"), "utf8").trim();
} catch {
  console.error(`No service token in ${dataDir}. Is the server running? Start it with \`./orcie up\` first.`);
  process.exit(1);
}
try {
  const res = await fetch(`http://127.0.0.1:${port}/api/2fa/reset`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
  if (res.status !== 204) {
    console.error(`The server refused the reset (${res.status}). Is it the instance that uses ${dataDir}?`);
    process.exit(1);
  }
  console.log("Two-factor sign-in is removed and you are signed out everywhere. Run `./orcie signin`, then set up 2FA again.");
} catch {
  console.error(`Could not reach the server on 127.0.0.1:${port}. Is it running? Start it with \`./orcie up\`.`);
  process.exit(1);
}
//# sourceMappingURL=twofa-reset.js.map
