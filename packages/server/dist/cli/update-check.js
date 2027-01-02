import { createRequire as __orcieCreateRequire } from "node:module"; const require = __orcieCreateRequire(import.meta.url);

// packages/server/src/cli/update-npm.ts
import { execFile, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

// packages/server/src/adapters/platform.ts
import { execFileSync } from "node:child_process";

// packages/relay/src/frames.ts
var MAX_FRAME = 256 * 1024;
var DATA_CHUNK = 64 * 1024;

// packages/contract/src/permissions.ts
var OWNER_ONLY_PERMISSIONS = [
  "people.view",
  "people.manage",
  "people.signout",
  "vault.use",
  "settings.signin",
  "settings.plugins",
  "settings.billing",
  "audit.view"
];
var LEGACY_KEY = {
  "rooms.read": ["room.read"],
  "rooms.post": ["room.post"],
  "agents.view": ["agent.view"],
  "agents.manage": ["agent.configure", "agent.run", "room.manage", "agent.share"],
  "people.view": ["people.view"],
  "people.manage": ["people.manage"],
  "people.signout": ["people.signout"],
  "vault.use": ["vault.use"],
  "settings.signin": ["settings.signin"],
  "settings.plugins": ["settings.plugins"],
  "settings.billing": ["settings.billing"],
  "audit.view": ["audit.view"]
};
var OWNER_ONLY_VERBS = OWNER_ONLY_PERMISSIONS.flatMap((k) => LEGACY_KEY[k]);

// packages/contract/src/session-policy.ts
var MIN = 6e4;
var HOUR = 60 * MIN;
var DAY = 24 * HOUR;
var SESSION_POLICY_DEFAULTS = {
  idleMs: 14 * DAY,
  maxMs: 30 * DAY,
  renew: true,
  recheckMs: 15 * MIN,
  graceMs: HOUR,
  geo: "off"
};
var SESSION_POLICY_LIMITS = {
  idleMs: { min: 5 * MIN, max: 90 * DAY },
  maxMs: { max: 365 * DAY },
  recheckMs: { min: MIN, max: DAY },
  graceMs: { min: 0, max: 7 * DAY },
  overrides: 100
};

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
var SECRET_WORD = "(?:key|token|secret|passwd|password|pwd|credentials?|auth)";
var SECRET_FLAG = new RegExp(`^-{1,2}[A-Za-z0-9_.-]*${SECRET_WORD}[A-Za-z0-9_.-]*$`, "i");
var SECRET_FLAG_EQ = new RegExp(`^(-{1,2}[A-Za-z0-9_.-]*${SECRET_WORD}[A-Za-z0-9_.-]*=)[\\s\\S]+$`, "i");
var SECRET_NAME = `(?:[A-Za-z_][A-Za-z0-9_.-]*${SECRET_WORD}[A-Za-z0-9_.-]*|${SECRET_WORD}(?:[_.0-9-][A-Za-z0-9_.-]*)?)`;
var SECRET_ASSIGN = new RegExp(`^(${SECRET_NAME}=)[\\s\\S]+$`, "i");
var INLINE_START = "(^|[\\s;&|(])";
var INLINE_VALUE = `(?!-)('[^']*'|"[^"]*"|[^\\s;&|)'"]+)`;
var INLINE_FLAG = new RegExp(`${INLINE_START}(-{1,2}[A-Za-z0-9_.-]*${SECRET_WORD}[A-Za-z0-9_.-]*(?:=|[ \\t]+))${INLINE_VALUE}`, "gi");
var INLINE_ASSIGN = new RegExp(`${INLINE_START}(${SECRET_NAME}=)${INLINE_VALUE}`, "gi");
var SECRET_HEADER = new RegExp(`^((?:-{1,2}[A-Za-z0-9_.-]+=)?[A-Za-z0-9_-]*(?:${SECRET_WORD}|cookie)[A-Za-z0-9_-]*\\s*:(?!//)\\s*)\\S[\\s\\S]*$`, "i");
var JSON_SECRET = new RegExp(`("[^"]*(?:${SECRET_WORD}|cookie)[^"]*"\\s*:\\s*)"(?:[^"\\\\]|\\\\.)*"`, "gi");
var JSON_SECRET_SQ = new RegExp(`('[^']*(?:${SECRET_WORD}|cookie)[^']*'\\s*:\\s*)'(?:[^'\\\\]|\\\\.)*'`, "gi");
var JSON_SECRET_ARRAY = new RegExp(`("[^"]*(?:${SECRET_WORD}|cookie)[^"]*"\\s*:\\s*\\[)([^\\]]*)\\]`, "gi");
var JSON_SECRET_BARE = new RegExp(`("[^"]*(?:${SECRET_WORD}|cookie)[^"]*"\\s*:\\s*)(-?\\d[\\d.eE+-]*|true|false)(?![\\w.+-])`, "gi");
var KNOWN_TOKEN = /^(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_\w{20,}|xox[abposr]-[\w-]{10,}|xapp-[\w-]{10,}|npm_[A-Za-z0-9]{36}|hf_[A-Za-z0-9]{30,}|sk-[\w-]{16,}|[sr]k_(?:live|test)_\w{10,}|glpat-[\w-]{20,}|A[KS]IA[0-9A-Z]{16}|AIza[\w-]{35}|eyJ[\w-]+\.[\w-]+\.[\w-]+)$/;
var KNOWN_TOKEN_IN = new RegExp(`(?<![\\w./-])${KNOWN_TOKEN.source.slice(1, -1)}(?![\\w-])`, "g");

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

// packages/contract/src/external.ts
var EXTERNAL_DEVICE_LIMITS = {
  maxDevices: 20,
  helloPerMinute: 10,
  heartbeatMs: 25e3,
  onlineMs: 75e3,
  seenWriteMs: 1e4,
  pruneOfflineMs: 30 * 864e5,
  sessionsMax: 64,
  adaptersMax: 16,
  capabilitiesMax: 16,
  nameMax: 64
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
  // gpt-6.3-astra (#236): in the Codex 0.180.0 catalog (minimal_client_version 0.177.0), code-mode only like the luna models.
  openai: { name: "OpenAI", models: ["gpt-6-luna", "gpt-5.6-luna", "gpt-6.3-astra"], retired: ["gpt-5.5", "gpt-6-sol"], accountList: true, supported: ["gpt-6-luna", "gpt-5.6-luna", "gpt-6.3-astra"] },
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

// packages/contract/src/plugins.ts
var PLUGIN_LIMITS = {
  /** §7: the package's files together, unpacked. */
  unpackedBytes: 20 * 1024 * 1024,
  /** The uploaded file, gzipped or not: the unpacked cap plus room for tar headers and padding. */
  packageBytes: 36 * 1024 * 1024,
  entries: 1e4,
  pathChars: 255,
  manifestBytes: 64 * 1024,
  signatureBytes: 4096,
  nameChars: 64,
  authorChars: 128,
  labelChars: 64,
  portsPerKind: 8,
  netHosts: 32,
  secrets: 16,
  /** #1440 slice 3b: of those, the most that may be `"url": true`. */
  urlSlots: 4,
  /** §4 hooks: the default and the most a manifest may ask for. */
  hookBodyDefault: 64 * 1024,
  hookBodyMax: 1024 * 1024,
  /** §4 protocol. */
  callTimeoutMs: 1e4,
  readyTimeoutMs: 2e4,
  messageBytes: 1024 * 1024,
  kvBytes: 1024 * 1024
};
var PLUGIN_AGENT_LIMITS = {
  /** §2 `ports.messages[]`. */
  messagesEntries: 4,
  messageLabelChars: 40,
  /** §3.2 `messages.post`: the member's `MEMBER_TEXT_MAX`. */
  postTextChars: 8e3,
  /** §3.5. */
  postsPerMinute: 30,
  postsPerThreadMinute: 10,
  postsPerDay: 2e3,
  /** §3.2 `key`: idempotent for 24 h, at most 10 000 kept per install. */
  postKeyChars: 128,
  postKeyTtlMs: 24 * 60 * 60 * 1e3,
  postKeys: 1e4,
  /** §2 `tools[]`. */
  tools: 16,
  toolDescriptionChars: 1024,
  toolSchemaBytes: 16 * 1024,
  /** §4.3 `tool.call`. */
  toolTimeoutMs: 3e4,
  toolInputBytes: 64 * 1024,
  toolOutputBytes: 64 * 1024,
  /** §4.5 reply guards: per thread in the window, and per plugin a day. */
  repliesPerThread: 5,
  replyWindowMs: 10 * 60 * 1e3,
  repliesPerDay: 200
};
var PLUGIN_CHAT_CHANNEL_LIMITS = {
  /** §2 `ports.channels[]`. */
  channelsEntries: 2,
  channelLabelChars: 40,
  channelSecrets: 4,
  /** §3.1/§3.2 field lengths. */
  tenantChars: 255,
  groupChars: 255,
  vendorIdChars: 128,
  senderNameChars: 40,
  groupLabelChars: 40,
  deliverTextChars: 8e3,
  /** §3.1 pairing: a code lives 10 min; 5 bad codes in 10 min lock pairing for 10 min. */
  pairCodeTtlMs: 10 * 60 * 1e3,
  pairBadCodes: 5,
  pairBadWindowMs: 10 * 60 * 1e3,
  pairLockMs: 10 * 60 * 1e3,
  /** §3.2 deliver rates. */
  deliversPerBindingMinute: 30,
  deliversPerSenderMinute: 6,
  deliversPerInstallMinute: 120,
  deliversPerInstallDay: 3e3,
  /** §3.2 dedupe: event rows per install, event keys for 24 h, message keys for 30 days. */
  eventRows: 1e5,
  eventKeyTtlMs: 24 * 60 * 60 * 1e3,
  messageKeyTtlMs: 30 * 24 * 60 * 60 * 1e3,
  /** §4 replies. */
  replyTextChars: 4e3,
  repliesPerThread: 10,
  replyWindowMs: 10 * 60 * 1e3,
  repliesPerBindingDay: 500,
  replyRetries: 3,
  replyRetryWindowMs: 2 * 60 * 1e3,
  /** §3.4 hooks: the per-binding key, verifies per request, how long a requestId stays valid, timestamp skew. */
  hookKeyChars: 22,
  verifiesPerRequest: 4,
  requestIdTtlMs: 6e4,
  timestampWindowMs: 5 * 60 * 1e3,
  /** #1795 §14.1/§14.2 [automapal-orcie-be]: `jwt-rs256`: the token, the key set, skew, the key-set cache and its fetch. */
  issuerChars: 255,
  audienceChars: 255,
  jwtTokenBytes: 8192,
  jwksBytes: 65536,
  jwtSkewMs: 5 * 60 * 1e3,
  jwksMinMs: 5 * 60 * 1e3,
  jwksMaxMs: 24 * 60 * 60 * 1e3,
  jwksDefaultMs: 60 * 60 * 1e3,
  jwksRefetchMs: 60 * 1e3,
  jwksStaleMs: 24 * 60 * 60 * 1e3,
  jwksTimeoutMs: 1e4
};
var MB = 1024 * 1024;
var PLUGIN_CHANNEL_FILE_LIMITS = {
  /** §2 `files.maxBytes`: 1 KB to the file store's cap. */
  maxBytesMin: 1024,
  maxBytes: FILE_LIMITS.maxBytes,
  /** §4.2 step 3: the binding's own cap until the owner changes it. */
  bindingBytesDefault: 10 * MB,
  /** §3.1 `files[]` per delivery or reply, and a `key`'s length. */
  filesPerMessage: FILE_LIMITS.attachmentsPerMessage,
  keyChars: 512,
  /** §4.2 step 2: inbound budget per binding. */
  inFilesPerDay: 50,
  inBytesPerDay: 200 * MB,
  storedBytes: 1024 * MB,
  /** §3.2: a saveRef lives 2 min; one transfer gets 60 s; nothing saved in 2 min is `stalled`, retried once after 30 s. */
  saveRefTtlMs: 2 * 60 * 1e3,
  transferTimeoutMs: 6e4,
  stalledMs: 2 * 60 * 1e3,
  retryAfterMs: 3e4,
  /** §3.2: downloads at once per install and pending per binding; over that, `busy`. */
  downloadsPerInstall: 4,
  pendingPerBinding: 20,
  /** §4.3: a held file is kept 7 days, then `expired`; a scanner that doesn't answer in 60 s leaves it held. */
  heldMs: 7 * 24 * 60 * 60 * 1e3,
  scanWaitMs: 6e4,
  /** §5: a `text/plain` file up to 32 KB is quoted in the turn; the turn waits up to 60 s for `scanning` files. */
  textQuoteBytes: 32 * 1024,
  turnWaitMs: 6e4,
  /** §6 step 6: outbound rate per binding; over it, `limited`. */
  outFilesPerHour: 20,
  outBytesPerDay: 200 * MB,
  /** §7: a revoke cuts a running transfer within 5 s. */
  revokeCutMs: 5e3
};
var PLUGIN_OAUTH_LIMITS = {
  perMinute: 30,
  marginMs: 6e4,
  responseMaxBytes: 64 * 1024,
  scopes: 8,
  scopeChars: 200,
  tokenChars: 4096,
  assertionSeconds: 300,
  expiresInMin: 60,
  expiresInMax: 86400
};
var PLUGIN_CLOUD_CALL_LIMITS = { perMinute: 60, mediaBytesPerDay: 50 * 1024 * 1024, bodyBytes: 1024 * 1024, mediaBytes: 10 * 1024 * 1024, pathChars: 512, queryKeys: 16 };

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
var MB2 = 1024 * 1024;
var DEFAULT_CAP = { globalBytes: 900 * MB2, perNameBytes: 300 * MB2, unauthNameBytes: 50 * MB2, unauthPerMinute: 30, unauthResponseBytes: 256 * 1024 };

// packages/relay/src/offline-page.ts
var T = {
  en: {
    title: "Orcie isn't connected",
    off: "This Orcie is linked, but its cloud access is turned off.",
    never: "This Orcie is linked, but it hasn't connected to the cloud yet.",
    offline: "This Orcie isn't connected right now. It may be switched off or offline.",
    seen: (d) => `Last seen ${d}.`,
    owner: "If it's yours, to connect it:",
    // #665: the real switch, word for word: Settings > Connections > Automapal cloud (Q82: Settings opens on one section, and the
    // cloud section is under Connections), the button apps/web/src/i18n/*.json call settings.cloud.access.expose.
    step1: "On your own network, open Orcie, go to Settings > Connections > Automapal cloud, and click \u201CExpose it to the cloud\u201D.",
    // Q120: a Mac refuses `setup --server` (server-install.ts) and links with `orcie connect` (ops.ts setupCloudNext, connect-core).
    step2: (cmd, mac) => `Not linked yet? On the machine Orcie runs on, run ${cmd} (on a Mac, ${mac}) and open the cloud link it prints.`
  },
  "zh-CN": {
    title: "Orcie \u672A\u8FDE\u63A5",
    off: "\u8FD9\u4E2A Orcie \u5DF2\u5173\u8054\uFF0C\u4F46\u5B83\u7684\u4E91\u7AEF\u8BBF\u95EE\u5DF2\u5173\u95ED\u3002",
    never: "\u8FD9\u4E2A Orcie \u5DF2\u5173\u8054\uFF0C\u4F46\u8FD8\u6CA1\u6709\u8FDE\u63A5\u8FC7\u4E91\u7AEF\u3002",
    offline: "\u8FD9\u4E2A Orcie \u73B0\u5728\u672A\u8FDE\u63A5\uFF0C\u53EF\u80FD\u5DF2\u5173\u673A\u6216\u79BB\u7EBF\u3002",
    seen: (d) => `\u6700\u8FD1\u4E00\u6B21\u5728\u7EBF\uFF1A${d}\u3002`,
    owner: "\u5982\u679C\u8FD9\u662F\u4F60\u7684 Orcie\uFF0C\u6309\u4EE5\u4E0B\u6B65\u9AA4\u8FDE\u63A5\uFF1A",
    step1: "\u5728\u4F60\u81EA\u5DF1\u7684\u7F51\u7EDC\u4E2D\u6253\u5F00 Orcie\uFF0C\u8FDB\u5165\u201C\u8BBE\u7F6E\u201D>\u201C\u8FDE\u63A5\u201D>\u201CAutomapal \u4E91\u201D\uFF0C\u70B9\u51FB\u201C\u5411\u4E91\u7AEF\u516C\u5F00\u201D\u3002",
    step2: (cmd, mac) => `\u8FD8\u6CA1\u6709\u5173\u8054\uFF1F\u5728\u8FD0\u884C Orcie \u7684\u673A\u5668\u4E0A\u8FD0\u884C ${cmd}\uFF08Mac \u4E0A\u8FD0\u884C ${mac}\uFF09\uFF0C\u7136\u540E\u6253\u5F00\u5B83\u663E\u793A\u7684\u4E91\u7AEF\u94FE\u63A5\u3002`
  }
};
var OFF_TEXT_EN = T.en.off;
var esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
function seenDay(ms, lang) {
  const d = new Date(ms);
  if (lang === "zh-CN") return `${d.getUTCFullYear()}\u5E74${d.getUTCMonth() + 1}\u6708${d.getUTCDate()}\u65E5`;
  return `${d.getUTCDate()} ${d.toLocaleString("en-GB", { month: "long", timeZone: "UTC" })} ${d.getUTCFullYear()}`;
}
var CSS = "body{font-family:system-ui,sans-serif;line-height:1.5;max-width:34rem;margin:3rem auto;padding:0 1rem;color:#1a1a1a;background:#fff}h1{font-size:1.375rem;margin:0 0 .75rem}p{margin:.5rem 0}ol{margin:.5rem 0;padding-left:1.5rem}li{margin:.375rem 0}code{font-family:ui-monospace,monospace;background:#f2f2f2;border-radius:4px;padding:.1em .35em;white-space:nowrap}.seen{color:#555}@media (prefers-color-scheme:dark){body{color:#eee;background:#151515}code{background:#2a2a2a}.seen{color:#bbb}}";
function offlinePage(kind, lang, lastSeen) {
  const t = T[lang];
  const cmd = "<code>sudo orcie setup --server</code>";
  const mac = "<code>orcie connect</code>";
  const seen = kind === "offline" && lastSeen !== void 0 && Number.isFinite(lastSeen) && lastSeen > 0 ? `<p class="seen">${esc(t.seen(seenDay(lastSeen, lang)))}</p>` : "";
  const steps = kind === "off" ? `<li>${esc(t.step1)}</li>` : `<li>${esc(t.step1)}</li><li>${esc(t.step2("\0", "")).replace("\0", cmd).replace("", mac)}</li>`;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(t.title)}</title><style>${CSS}</style></head><body><main><h1>${esc(t.title)}</h1><p>${esc(t[kind])}</p>${seen}<p>${esc(t.owner)}</p><ol>${steps}</ol></main></body></html>`;
}

// packages/relay/src/sni.ts
var HELLO_MAX = 16 * 1024;
var ALERT_UNRECOGNIZED_NAME = Buffer.from([21, 3, 3, 0, 2, 2, 112]);

// packages/relay/src/relay.ts
var CLOUD_BODY_MAX = 256 * 1024;
var PRE_SESSION_BODY = 256 * 1024;
var PRE_SESSION_UPGRADE = 16 * 1024;
var PUSH_BODY_MAX = 1024 * 1024;
var PUSH_ENVELOPE_MAX = 8 * 1024;

// packages/relay/src/instance-limits.ts
var PRE_SESSION_BODY2 = 256 * 1024;
var PRE_SESSION_UPGRADE2 = 16 * 1024;

// packages/relay/src/client.ts
var PUSH_BODY_LIMIT = 1024 * 1024;
var NOT_CONNECTED = { en: offlinePage("off", "en"), "zh-CN": offlinePage("off", "zh-CN") };
var NOT_CONNECTED_PAGE = NOT_CONNECTED.en;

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
