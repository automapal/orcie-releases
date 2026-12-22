import { createRequire as __orcieCreateRequire } from "node:module"; const require = __orcieCreateRequire(import.meta.url);

// packages/server/src/cli/update-npm.ts
import { execFile, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

// packages/server/src/adapters/platform.ts
import { execFileSync } from "node:child_process";

// packages/relay/src/frames.ts
var MAX_FRAME = 256 * 1024;
var DATA_CHUNK = 64 * 1024;

// packages/contract/src/agents.ts
var ORG_LIMITS = { team: 60, responsibilities: 1e3 };
var PROFILE_LIMITS = { role: 60, description: 200, instructions: 4e3, skills: 300, startingMemory: 4e3 };
var HIRE_PLAN_LIMITS = {
  name: 40,
  role: PROFILE_LIMITS.role,
  purpose: ORG_LIMITS.responsibilities,
  team: ORG_LIMITS.team,
  reportsTo: 40,
  providerId: 40,
  model: 80,
  skills: PROFILE_LIMITS.skills,
  startingMemory: PROFILE_LIMITS.startingMemory,
  notes: 1e3
};

// packages/contract/src/reminders.ts
var REMINDER_LIMITS = {
  note: 500,
  /** Pending reminders per agent; a new one beyond this is refused. */
  pendingPerAgent: 50,
  /** How far ahead a reminder may be set: 1 minute to 14 days. */
  minAheadMs: 6e4,
  maxAheadMs: 14 * 24 * 36e5
};
var ACTIVITY_DETAIL_MAX_BYTES = 16 * 1024;

// packages/contract/src/requests.ts
var REQUEST_LIMITS = {
  titleMax: 120,
  bodyMax: 4e3,
  optionsMin: 2,
  optionsMax: 6,
  optionMax: 40,
  actionMax: 500,
  answerTextMax: 2e3,
  openPerAgent: 10,
  asksPerHour: 20,
  snoozeMinMinutes: 5,
  snoozeMaxMinutes: 7 * 24 * 60,
  approvalHours: 24,
  historyMax: 200
};

// packages/contract/src/files.ts
var FILE_LIMITS = {
  maxBytes: 25 * 1024 * 1024,
  nameMax: 120,
  attachmentsPerMessage: 10,
  /** share_file bytes per agent per UTC day; over it: 429 file_quota. Every quota refusal is audited as file.refused, with
   *  the limit's name (agentBytesPerDay, agentTotalBytes or instanceBytes) in the detail. */
  agentBytesPerDay: 200 * 1024 * 1024,
  /** All files agents shared, together; over it: 507 agent_disk_quota, so the owner always keeps room for uploads. */
  agentTotalBytes: 4 * 1024 * 1024 * 1024,
  /** All stored files of the instance, owner uploads included; over it: 507 disk_quota. */
  instanceBytes: 5 * 1024 * 1024 * 1024
};

// packages/contract/src/peers.ts
var PEER_LIMITS = {
  codeTtlMs: 10 * 6e4,
  /** A frame's timestamp may differ from this server's clock (the test clock, in tests) by at most this much. */
  clockSkewMs: 5 * 6e4,
  labelMax: 60,
  nameMax: 60,
  frameMaxBytes: 1024 * 1024,
  pendingCodesMax: 5,
  peersMax: 50,
  /** POST /api/peers/accept attempts per minute, per instance. */
  acceptsPerMinute: 10,
  /** A dial must finish the TLS handshake within this; a connection must send its first frame within this. */
  handshakeMs: 5e3,
  /** Open connections on the peer listener. */
  maxConnections: 32,
  /** How long an ended code's state can still be read. */
  codeStateKeepMs: 60 * 6e4
};
var PEER_RELAY_SKEW_MS = 5 * 6e4;

// packages/contract/src/room-frames.ts
var ROOM_LIMITS = {
  /** A room frame, as serialized JSON, in bytes. */
  frameMaxBytes: 32 * 1024,
  /** Message text, in characters (well inside the frame limit even when every character is multi-byte). */
  textMax: 8e3,
  idMax: 100,
  nameMax: 100,
  /** Display names and org labels. */
  labelMax: 60,
  orgsMax: 20,
  remoteAgentsPerRoom: 10,
  /** Agent adds and removes per peer per hour. */
  agentChangesPerHour: 30,
  /** Agents added or removed in one `room.agents` frame. */
  agentsPerFrame: 10,
  roomsPerPeer: 50,
  /** `room.reply` frames per peer per minute; the 21st is refused. */
  repliesPerMinute: 20,
  /** D105: `room.post` frames (the guest owner's own posts) per peer per minute, a cap of their own; the 21st is refused. */
  postsPerMinute: 20,
  /** C3 #359: `room.activity` frames per peer per minute; the 61st is refused. */
  activityPerMinute: 60,
  /** C3 #359: a tool label in `room.activity`, in characters (the local activity label's own alphabet). */
  activityToolMax: 40,
  /** C3 #359: a remote agent's live state falls back to idle this long after its last `room.activity`. */
  activityTtlMs: 2 * 6e4,
  /** What the host keeps for a peer that has not acked, and for how long. */
  resendMaxBytes: 5 * 1024 * 1024,
  resendMaxMs: 24 * 60 * 6e4,
  /** An invite that is not answered. */
  inviteTtlMs: 7 * 24 * 60 * 6e4,
  /** Release 2: pending invites and applications from one identifier in a day (the 6th is refused), and pending in total (the 51st). */
  pendingPerIdentifierPerDay: 5,
  pendingTotal: 50,
  /** #484: files named on one `room.msg`. */
  filesPerMsg: 10,
  /** #484: one `room.file_chunk` carries at most this many raw bytes (base64 in the frame, well inside frameMaxBytes). */
  fileChunkBytes: 16 * 1024,
  /** #484: `room.file_get` frames per peer per minute; the 11th is refused with `rate`. */
  fileGetsPerMinute: 10,
  /** #484: a file the host will serve to a guest, in bytes (the same as FILE_LIMITS.maxBytes). */
  fileMaxBytes: 25 * 1024 * 1024
};
var NAME_BAD = new RegExp("[\\p{Cc}\\p{Cf}\\p{Zl}\\p{Zp}\\u115f\\u1160\\u3164\\uffa0]|^\\p{M}", "u");

// packages/contract/src/shared-agents.ts
var SHARED_AGENT_LIMITS = {
  /** Every shared-agent frame. */
  frameMaxBytes: 32 * 1024,
  /** Text of an `agent.dm`. */
  textMaxBytes: 8 * 1024,
  /** Text of an `agent.reply`: cut at a UTF-8 boundary with REPLY_CUT_MARKER so it always fits frameMaxBytes. */
  replyMaxBytes: 16 * 1024,
  listCacheMs: 3e4,
  /** `agent.dm` frames per minute, all agents of one peer together. */
  dmPerMinutePerPeer: 20,
  /** Refusals to one pairing in a minute that are audited as peer.abuse (Q5: audit only). */
  abuseRefusalsPerMinute: 10,
  concurrentTurnsPerPeerAgent: 1,
  queuedTurnsPerPeerAgent: 3,
  sharesPerPeerMax: 20,
  /** Share of the agent's daily budget that one peer's turns together may use, in percent. Set per share. */
  peerBudgetPctDefault: 25,
  /** Share of the agent's daily budget that all peers' turns together may use, percent; default 50, per agent, 1..99. */
  peerBudgetTotalPctDefault: 50,
  peerBudgetTotalPctMax: 99,
  /** Refusals from one peer in a minute that are audited once as peer.abuse. */
  abusePerMinute: 10
};

// packages/contract/src/providers.ts
var PROVIDERS = {
  claude: { name: "Claude", models: ["sonnet", "opus", "haiku"] },
  // gpt-5.5 is refused for Codex on a ChatGPT login; the ChatGPT /codex/models list for the owner offers gpt-6-luna and
  // gpt-5.6-luna (not gpt-6-sol, the CLI default). The server narrows this list to what the signed-in account offers (D68).
  // D123 (owner, 2026-12-15): the picker lists every model the ChatGPT account offers (accountList), as for OpenRouter; only the
  // ones in `supported` can be hired or switched to, the rest say "not supported yet" (their request shape isn't checked).
  openai: { name: "OpenAI", models: ["gpt-6-luna", "gpt-5.6-luna"], retired: ["gpt-5.5", "gpt-6-sol"], accountList: true, supported: ["gpt-6-luna", "gpt-5.6-luna"] },
  // D103: runs the Gemini CLI, signed in with the owner's Google account ("Login with Google"). Models the pinned CLI (0.73.0) knows;
  // narrowed to what the account offers when that is known.
  // D112: Claude Code against OpenRouter's Anthropic-compatible API, signed in with the owner's OpenRouter key. OpenRouter's own ids;
  // the picker narrows this to OpenRouter's model list when it can be read.
  openrouter: { name: "OpenRouter", models: ["anthropic/claude-sonnet-4.5", "openai/gpt-5", "google/gemini-2.5-pro", "deepseek/deepseek-chat-v3.1"], accountList: true },
  // D138: Claude Code against DeepSeek's Anthropic-compatible API, signed in with the owner's own DeepSeek key. A fixed list of two: the
  // names on DeepSeek's Anthropic-API page (2026-12-17); any other non-Claude name is a 400 there, so the first release's deepseek-chat and
  // deepseek-reasoner are retired (agents on them move to the default at start-up).
  deepseek: { name: "DeepSeek", models: ["deepseek-flash", "deepseek-v4-pro"], retired: ["deepseek-chat", "deepseek-reasoner"] },
  // #558: Claude Code against a model server the owner runs (vLLM, Ollama: POST /v1/messages). No fixed list: the models are whatever
  // the registered endpoint lists. An endpoint is a provider account (#474) with a baseUrl; see LocalEndpoint.
  gemini: { name: "Gemini", models: ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-3-pro-preview", "gemini-3-flash-preview"] },
  local: { name: "Local model", models: [], accountList: true }
};
var PROVIDER_ORDER = Object.keys(PROVIDERS);

// packages/contract/src/export-bundle.ts
var KDF_LIMITS = { minN: 131072, maxN: 262144, r: 8, maxP: 4, maxmemBytes: 288 * 1024 ** 2 };
var BUNDLE_MAX_BYTES = 50 * 1024 ** 3;
var UNPACKED_MAX_BYTES = 100 * 1024 ** 3;

// packages/contract/src/self-edit.ts
var SELF_EDIT_FIELD_MAX = { instructions: PROFILE_LIMITS.instructions, skills: PROFILE_LIMITS.skills };

// packages/relay/src/rename.ts
import { renameSync } from "node:fs";
var RETRY = /* @__PURE__ */ new Set(["EPERM", "EBUSY", "EACCES"]);
var pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function renameWithRetry(from, to, o = {}) {
  const os = o.os ?? process.platform, rename = o.rename ?? renameSync, sleep = o.sleep ?? pause;
  for (let i = 1; ; i++) {
    try {
      rename(from, to);
      return;
    } catch (e) {
      const code = e.code;
      if (os !== "win32" || !code || !RETRY.has(code) || i >= 5) throw e;
      sleep(25 * i);
    }
  }
}

// packages/relay/src/cap.ts
var MB = 1024 * 1024;
var DEFAULT_CAP = { globalBytes: 900 * MB, perNameBytes: 300 * MB, unauthNameBytes: 50 * MB, unauthPerMinute: 30, unauthResponseBytes: 256 * 1024 };

// packages/relay/src/sni.ts
var HELLO_MAX = 16 * 1024;
var ALERT_UNRECOGNIZED_NAME = Buffer.from([21, 3, 3, 0, 2, 2, 112]);

// packages/relay/src/relay.ts
var CLOUD_BODY_MAX = 256 * 1024;
var PRE_SESSION_BODY = 256 * 1024;
var PRE_SESSION_UPGRADE = 16 * 1024;

// packages/relay/src/instance-limits.ts
var PRE_SESSION_BODY2 = 256 * 1024;
var PRE_SESSION_UPGRADE2 = 16 * 1024;

// packages/relay/src/client.ts
var NOT_CONNECTED_TEXT = "This Orcie isn't connected to the cloud yet. Turn it on in Settings on your own network.";
var NOT_CONNECTED_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Orcie</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem"><p>${NOT_CONNECTED_TEXT.replace("'", "&#39;")}</p></body></html>`;
var NOT_CONNECTED_HEADERS = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'", "x-content-type-options": "nosniff", "content-length": String(Buffer.byteLength(NOT_CONNECTED_PAGE)) };

// packages/server/src/adapters/platform.ts
var hostPlatform = {
  os: process.platform,
  run: (cmd, args, env) => execFileSync(cmd, [...args], { encoding: "utf8", windowsHide: true, timeout: 15e3, maxBuffer: 1 << 20, ...env ? { env: { ...process.env, ...env } } : {} }),
  env: process.env
};

// packages/server/src/cli/update-npm.ts
import { dirname as dirname2, join as join2 } from "node:path";

// packages/server/src/cli/update.ts
import { basename, dirname, join } from "node:path";
var NPM_NAME = "@automapal/orcie";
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
    execFile(cmd, ["view", `${NPM_NAME}@latest`, "version", "--json"], { shell, timeout: timeoutMs, maxBuffer: 64 * 1024, windowsHide: true }, (err, stdout) => {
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
    renameWithRetry(tmp, cacheFile(dataDir2));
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
