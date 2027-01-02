import { createRequire as __orcieCreateRequire } from "node:module"; const require = __orcieCreateRequire(import.meta.url);

// packages/server/src/cli/mirrors.ts
var NODE_IMAGE_TAG = "node:24.22.3-slim";
var NODE_IMAGE_DIGEST = "sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530";
var URL_OK = /^https?:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?(?::[0-9]{1,5})?(?:\/[A-Za-z0-9._~%+-]+)*\/?$/;
var IMAGE_OK = new RegExp(`^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?(?::[0-9]{1,5})?(?:/[a-z0-9._-]+)*/${NODE_IMAGE_TAG.replace(/[.]/g, "\\.")}$`);
function mirrorsFromEnv(env) {
  const m = {};
  const url3 = (key, field2) => {
    const v = env[key]?.trim();
    if (!v) return void 0;
    if (v.length > 300 || !URL_OK.test(v)) return `${key} must be a plain http(s) address, like https://mirror.example.org/path`;
    m[field2] = v.replace(/\/+$/, "");
    return void 0;
  };
  const errs = [url3("ORCIE_NPM_REGISTRY", "npmRegistry"), url3("ORCIE_APT_MIRROR", "aptMirror"), url3("ORCIE_PROTOC_BASE", "protocBase"), url3("ORCIE_FFMPEG_BASE", "ffmpegBase"), url3("ORCIE_WHISPER_SRC_BASE", "whisperSrcBase"), url3("ORCIE_WHISPER_BASE", "whisperBase")];
  const img = env["ORCIE_NODE_IMAGE"]?.trim();
  if (img) {
    if (img.length > 300 || !IMAGE_OK.test(img)) errs.push(`ORCIE_NODE_IMAGE must be a registry path ending in /${NODE_IMAGE_TAG}, like registry.example.org/library/${NODE_IMAGE_TAG}`);
    else m.nodeImage = img;
  }
  const error = errs.find((e) => e !== void 0);
  return error ? { ok: false, error } : { ok: true, mirrors: m };
}
function mirrorBuildArgs(m) {
  if (!m) return [];
  const pairs = [["NODE_IMAGE", m.nodeImage ? `${m.nodeImage}@${NODE_IMAGE_DIGEST}` : void 0], ["NPM_REGISTRY", m.npmRegistry], ["APT_MIRROR", m.aptMirror], ["PROTOC_BASE", m.protocBase], ["FFMPEG_BASE", m.ffmpegBase], ["WHISPER_SRC_BASE", m.whisperSrcBase], ["WHISPER_BASE", m.whisperBase]];
  return pairs.flatMap(([k, v]) => v ? ["--build-arg", `${k}=${v}`] : []);
}

// packages/server/src/adapters/chatgpt-login.ts
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";

// packages/server/src/adapters/openai-rules.ts
var OPENAI_TOOL_TYPES = ["function", "custom"];
var OPENAI_TOP_TOOL_TYPES = [...OPENAI_TOOL_TYPES, "tool_search"];
var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var VISIBLE = /^[\x21-\x7e]{20,8000}$/;
var ACCOUNT = /^[A-Za-z0-9_-]{1,100}$/;
function parseOpenAICredential(stored) {
  let j;
  try {
    j = JSON.parse(stored);
  } catch {
    return void 0;
  }
  if (!isObj(j)) return void 0;
  if (j["kind"] === "chatgpt" && typeof j["accessToken"] === "string" && VISIBLE.test(j["accessToken"]) && typeof j["accountId"] === "string" && ACCOUNT.test(j["accountId"]))
    return { kind: "chatgpt", accessToken: j["accessToken"], accountId: j["accountId"], ...typeof j["refreshToken"] === "string" ? { refreshToken: j["refreshToken"] } : {}, ...typeof j["expiresAt"] === "number" ? { expiresAt: j["expiresAt"] } : {} };
  return void 0;
}

// packages/server/src/adapters/chatgpt-login.ts
var OPENAI_PROVIDER = "openai";
var AUTH_ISSUER = "https://auth.openai.com";
var CODEX_CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann";
var CALLBACK_PORT = 1455;
var SCOPE = "openid profile email offline_access";
var LOGIN_TTL_MS = 10 * 6e4;
var REFRESH_WINDOW_MS = 5 * 6e4;
var b64url = (b) => b.toString("base64url");
function jwtClaims(jwt) {
  if (typeof jwt !== "string") return void 0;
  const p = jwt.split(".")[1];
  if (!p) return void 0;
  try {
    const j = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
    return typeof j === "object" && j !== null ? j : void 0;
  } catch {
    return void 0;
  }
}
function accountIdOf(idToken, accessToken) {
  for (const t of [idToken, accessToken]) {
    const auth = jwtClaims(t)?.["https://api.openai.com/auth"];
    const id = typeof auth === "object" && auth !== null ? auth["chatgpt_account_id"] : void 0;
    if (typeof id === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(id)) return id;
  }
  return void 0;
}
function expiryOf(accessToken, expiresIn, now) {
  const exp = jwtClaims(accessToken)?.["exp"];
  if (typeof exp === "number" && Number.isFinite(exp)) return exp * 1e3;
  return typeof expiresIn === "number" && expiresIn > 0 ? now + expiresIn * 1e3 : void 0;
}
function credentialFrom(t, now, previous) {
  if (typeof t.access_token !== "string") return void 0;
  const accountId = accountIdOf(t.id_token, t.access_token) ?? (previous?.kind === "chatgpt" ? previous.accountId : void 0);
  if (!accountId) return void 0;
  const refreshToken = typeof t.refresh_token === "string" ? t.refresh_token : previous?.kind === "chatgpt" ? previous.refreshToken : void 0;
  const expiresAt = expiryOf(t.access_token, t.expires_in, now);
  const c = { kind: "chatgpt", accessToken: t.access_token, accountId, ...refreshToken ? { refreshToken } : {}, ...expiresAt ? { expiresAt } : {} };
  return parseOpenAICredential(JSON.stringify(c)) ? c : void 0;
}
var active;
async function startChatGPTLogin(o) {
  active?.cancel();
  const doFetch = o.fetch ?? fetch;
  const issuer = (o.issuer ?? AUTH_ISSUER).replace(/\/+$/, "");
  const now = o.now ?? Date.now;
  const verifier = b64url(randomBytes(64));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const state = b64url(randomBytes(32));
  let settle;
  const done = new Promise((ok, fail) => {
    settle = { ok, fail: (why) => fail(new Error(why)) };
  });
  done.catch(() => void 0);
  let finished = false;
  let server;
  const finish = (why) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    server?.close();
    if (active === handle) active = void 0;
    if (why) settle.fail(why);
    else settle.ok();
  };
  const handle = { cancel: () => finish("the ChatGPT sign-in was cancelled") };
  const timer = setTimeout(() => finish("the ChatGPT sign-in timed out (10 minutes); start it again"), LOGIN_TTL_MS);
  timer.unref?.();
  const page = (res, code, text) => {
    res.writeHead(code, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff" });
    res.end(`<!doctype html><meta charset="utf-8"><title>Orcie</title><p style="font:16px system-ui;margin:3em">${text}</p>`);
  };
  server = createServer((req, res) => {
    const u = new URL(req.url ?? "/", "http://127.0.0.1");
    if (req.method !== "GET" || u.pathname !== "/auth/callback") return page(res, 404, "Not found.");
    const got = Buffer.from(u.searchParams.get("state") ?? "");
    const want = Buffer.from(state);
    if (got.length !== want.length || !timingSafeEqual(got, want)) return page(res, 400, "This sign-in link is not the one Orcie started. Start the sign-in again from Orcie.");
    const code = u.searchParams.get("code");
    if (!code) {
      page(res, 400, "ChatGPT sign-in did not finish. You can close this tab and try again.");
      return finish("ChatGPT sign-in was not completed");
    }
    void (async () => {
      const c = await exchange(doFetch, issuer, code, redirectUri, verifier, now());
      if (!c) {
        page(res, 502, "OpenAI did not complete the sign-in. You can close this tab and try again.");
        return finish("OpenAI did not complete the sign-in; nothing was saved");
      }
      o.credentials.put("provider", OPENAI_PROVIDER, JSON.stringify(c));
      page(res, 200, "Signed in to ChatGPT. You can close this tab and go back to Orcie.");
      finish();
    })();
  });
  await new Promise((ok, fail) => {
    server.once("error", fail);
    server.listen(o.port ?? CALLBACK_PORT, "127.0.0.1", () => ok());
  }).catch((e) => {
    finish("port in use");
    throw new Error(e?.code === "EADDRINUSE" ? `port ${o.port ?? CALLBACK_PORT} is in use (another ChatGPT or Codex sign-in running?); close it and try again` : "could not start the sign-in listener");
  });
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : CALLBACK_PORT;
  const redirectUri = `http://127.0.0.1:${port}/auth/callback`;
  const q = new URLSearchParams({
    response_type: "code",
    client_id: CODEX_CLIENT_ID,
    redirect_uri: redirectUri,
    scope: SCOPE,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state,
    id_token_add_organizations: "true",
    codex_cli_simplified_flow: "true",
    originator: "codex_cli_rs"
  });
  active = handle;
  return { url: `${issuer}/oauth/authorize?${q.toString()}`, done, cancel: handle.cancel };
}
var SIGNIN_HOST = "auth.openai.com";
var DEVICE_TTL_MS = 15 * 6e4;
function createDeviceSignIns(o) {
  const doFetch = o.fetch ?? fetch;
  const now = o.now ?? Date.now;
  const issuer = (o.issuer ?? AUTH_ISSUER).replace(/\/+$/, "");
  const accounts = `${issuer}/api/accounts`;
  let current;
  const sameId = (a, b) => {
    const x = Buffer.from(a), y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
  };
  const mine = (id, session) => current && sameId(current.id, id) && sameId(current.session, session) ? current : void 0;
  const statusOf = (f) => f.status === "waiting" && now() >= f.expires ? "expired" : f.status;
  async function start(session) {
    if (current && statusOf(current) === "waiting") return { ok: false, code: "signin_in_progress" };
    let uc;
    try {
      const r = await doFetch(`${accounts}/deviceauth/usercode`, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(3e4), headers: { "content-type": "application/json" }, body: JSON.stringify({ client_id: CODEX_CLIENT_ID }) });
      if (r.status === 404) {
        await r.body?.cancel().catch(() => void 0);
        return { ok: false, code: "device_code_unavailable" };
      }
      if (!r.ok) {
        await r.body?.cancel().catch(() => void 0);
        return { ok: false, code: "provider_unreachable" };
      }
      uc = await r.json();
    } catch {
      return { ok: false, code: "provider_unreachable" };
    }
    const deviceAuthId = uc.device_auth_id;
    const userCode = uc.user_code ?? uc.usercode;
    if (typeof deviceAuthId !== "string" || !/^[\x21-\x7e]{1,500}$/.test(deviceAuthId) || typeof userCode !== "string" || !/^[A-Za-z0-9-]{4,32}$/.test(userCode)) return { ok: false, code: "provider_unreachable" };
    const verificationUrl = `${(o.linkIssuer ?? AUTH_ISSUER).replace(/\/+$/, "")}/codex/device`;
    let vu;
    try {
      vu = new URL(verificationUrl);
    } catch {
      return { ok: false, code: "provider_unreachable" };
    }
    const host = o.signinHost ?? SIGNIN_HOST;
    if (vu.hostname !== host || vu.protocol !== "https:" && o.signinHost === void 0) return { ok: false, code: "provider_unreachable" };
    if (current && statusOf(current) === "waiting") return { ok: false, code: "signin_in_progress" };
    const n2 = Number(typeof uc.interval === "string" ? uc.interval.trim() : uc.interval);
    const interval = Math.max(o.minIntervalMs ?? 1e3, (uc.interval !== void 0 && Number.isFinite(n2) && n2 >= 0 ? Math.min(n2, 60) : 5) * 1e3);
    let stopped = false;
    let timer;
    const flow = { id: randomBytes(24).toString("base64url"), session, status: "waiting", expires: now() + DEVICE_TTL_MS, stop: () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    } };
    current = flow;
    o.onEvent?.("provider.signin_started");
    const end = (s) => {
      if (flow.status !== "waiting") return;
      flow.status = s;
      flow.stop();
      o.onEvent?.(s === "done" ? "provider.signed_in" : s === "expired" ? "provider.signin_expired" : "provider.signin_denied");
    };
    const poll = async () => {
      if (stopped) return;
      if (now() >= flow.expires) return end("expired");
      let r;
      try {
        r = await doFetch(`${accounts}/deviceauth/token`, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(3e4), headers: { "content-type": "application/json" }, body: JSON.stringify({ device_auth_id: deviceAuthId, user_code: userCode }) });
      } catch {
        if (!stopped) {
          timer = setTimeout(() => void poll(), interval);
          timer.unref?.();
        }
        return;
      }
      if (stopped) {
        await r.body?.cancel().catch(() => void 0);
        return;
      }
      if (r.status === 403 || r.status === 404) {
        await r.body?.cancel().catch(() => void 0);
        timer = setTimeout(() => void poll(), interval);
        timer.unref?.();
        return;
      }
      if (!r.ok) {
        await r.body?.cancel().catch(() => void 0);
        return end("denied");
      }
      let code;
      try {
        code = await r.json();
      } catch {
        return end("denied");
      }
      if (typeof code.authorization_code !== "string" || typeof code.code_verifier !== "string") return end("denied");
      const c = await exchange(doFetch, issuer, code.authorization_code, `${issuer}/deviceauth/callback`, code.code_verifier, now());
      if (stopped) return;
      if (!c) return end("denied");
      o.credentials.put("provider", OPENAI_PROVIDER, JSON.stringify(c));
      end("done");
    };
    timer = setTimeout(() => void poll(), interval);
    timer.unref?.();
    return { ok: true, value: { id: flow.id, verificationUrl, userCode, expiresAt: new Date(flow.expires).toISOString() } };
  }
  return {
    start,
    /** The flow's status for the session that started it; undefined (404) for any other id or session. */
    status(id, session) {
      const f = mine(id, session);
      if (!f) return void 0;
      const s = statusOf(f);
      if (s === "expired" && f.status === "waiting") {
        f.status = "expired";
        f.stop();
        o.onEvent?.("provider.signin_expired");
      }
      return s;
    },
    /** Cancels the session's own flow; false (404) for any other id or session. */
    cancel(id, session) {
      const f = mine(id, session);
      if (!f) return false;
      f.stop();
      if (current === f) current = void 0;
      return true;
    },
    /** Cancels this session's own waiting flow, without its id (a reloaded page); false (404) if it has none. */
    cancelMine(session) {
      const f = current;
      if (!f || !sameId(f.session, session) || statusOf(f) !== "waiting") return false;
      f.stop();
      current = void 0;
      return true;
    },
    /** Stops polling (server shutdown). */
    close() {
      current?.stop();
    }
  };
}
async function exchange(doFetch, issuer, code, redirectUri, verifier, now) {
  try {
    const r = await doFetch(`${issuer}/oauth/token`, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(3e4),
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri, client_id: CODEX_CLIENT_ID, code_verifier: verifier }).toString()
    });
    if (!r.ok) {
      await r.body?.cancel().catch(() => void 0);
      return void 0;
    }
    return credentialFrom(await r.json(), now);
  } catch {
    return void 0;
  }
}

// packages/server/src/adapters/gemini-login.ts
import { createHash as createHash2, randomBytes as randomBytes2 } from "node:crypto";

// packages/contract/src/ids.ts
var ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
function isValidId(value) {
  return typeof value === "string" && ID_PATTERN.test(value);
}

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

// packages/contract/src/vault.ts
var CODE_HOST_DEFAULT_ACCOUNT = "x-access-token";
var CODE_HOST_GITLAB_ACCOUNT = "oauth2";
var CODE_HOST_PATTERN = /^((?![0-9.]+(:|$))[a-z0-9]([a-z0-9-]{0,62}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,62}[a-z0-9])?)+|((25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9]))(:([1-9][0-9]{0,3}|[1-5][0-9]{4}|6[0-4][0-9]{3}|65[0-4][0-9]{2}|655[0-2][0-9]|6553[0-5]))?$/;
var GITHUB_TOKEN_PATTERN = /^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/;
var GITLAB_TOKEN_PATTERN = /^glpat-[A-Za-z0-9_.-]{20,}$/;
var codeHostDefaultAccount = (secret) => GITLAB_TOKEN_PATTERN.test(secret) ? CODE_HOST_GITLAB_ACCOUNT : CODE_HOST_DEFAULT_ACCOUNT;
var codeHostSecretOk = (host, secret) => host !== "github.com" || GITHUB_TOKEN_PATTERN.test(secret);
var isCodeHost = (v) => typeof v === "string" && v.length <= 253 && CODE_HOST_PATTERN.test(v);
var isAgentPrefix = (v) => typeof v === "string" && v.trim().length > 0 && v.length <= 64 && !/[\0-\x1f\x7f]/.test(v);
function codeHostRepoPath(raw) {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 1024) return void 0;
  const p = raw.replace(/\/+$/, "").replace(/\.git$/i, "").toLowerCase();
  if (!CODE_HOST_REPO_SCOPE_PATTERN.test(p)) return void 0;
  return p.split("/").some((s) => s === "." || s === "..") ? void 0 : p;
}
var CODE_HOST_REPO_SCOPE_PATTERN = /^[A-Za-z0-9._-]{1,100}(\/[A-Za-z0-9._-]{1,100}){0,19}$/;
var VAULT_MIN_GRANTABLE = 8;
var VAULT_SECRET_MAX = 2e3;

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
var CLAUDE_TOKEN_PATTERN = /^sk-ant-oat\d{2}-[A-Za-z0-9_-]{20,}$/;
var CLAUDE_TOKEN_MAX = 2e3;
var normalizeClaudeToken = (s) => s.replace(/[ \t\r\n\f\v]+/g, "");
var isClaudeToken = (cleaned) => cleaned.length <= CLAUDE_TOKEN_MAX && CLAUDE_TOKEN_PATTERN.test(cleaned);
var CLAUDE_TOKEN_HINT = "Paste the token that `claude setup-token` printed (it starts with sk-ant-oat).";

// packages/contract/src/system-vm.ts
var VM_DEFAULT_DISK_GIB = 60;
function maxVmSize(host) {
  const cpus2 = Math.max(1, Math.floor(host.cpus) - 2);
  const memGiB = Math.max(1, Math.floor(host.memGiB - Math.max(2, host.memGiB / 4)));
  return { cpus: cpus2, memGiB, diskGiB: 1024 };
}
function recommendedVmSize(host) {
  const max = maxVmSize(host);
  return {
    cpus: Math.max(1, Math.min(4, max.cpus)),
    memGiB: Math.max(1, Math.min(8, Math.floor(host.memGiB / 2), max.memGiB)),
    diskGiB: VM_DEFAULT_DISK_GIB
  };
}

// packages/contract/src/export-bundle.ts
var KDF_LIMITS = { minN: 131072, maxN: 262144, r: 8, maxP: 4, maxmemBytes: 288 * 1024 ** 2 };
var BUNDLE_MAX_BYTES = 50 * 1024 ** 3;
var UNPACKED_MAX_BYTES = 100 * 1024 ** 3;

// packages/contract/src/self-edit.ts
var SELF_EDIT_FIELD_MAX = { instructions: PROFILE_LIMITS.instructions, skills: PROFILE_LIMITS.skills };

// packages/contract/src/plugins.ts
var PLUGIN_MANIFEST_FILE = "orcie-plugin.json";
var PLUGIN_ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
var PLUGIN_ID_MIN = 2;
var PLUGIN_ID_MAX = 32;
var PLUGIN_PORT_ID = PLUGIN_ID;
var PLUGIN_CHANNEL_ID = /^[a-z][a-z0-9-]{1,31}$/;
var PLUGIN_CHANNEL_SEPARATOR = "--";
var pluginChannelId = (pluginId, portId) => `${pluginId}${PLUGIN_CHANNEL_SEPARATOR}${portId}`;
var PLUGIN_UNSAFE_TEXT = /[\u0000-\u001f\u007f-\u009f\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/;
var PLUGIN_API_VERSION = "1.2.0";
var PLUGIN_RUNTIMES = ["node20"];
var PLUGIN_PEOPLE_GRANTS = ["link"];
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
var PLUGIN_MESSAGE_AS = ["self", "member"];
var PLUGIN_TOOL_LABELS = ["read", "write"];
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
var PLUGIN_OAUTH_SCOPE = /^[\x21-\x7e]{1,200}$/;
var PLUGIN_CHANNEL_PAIR_CODE = /^orcie-[0-9A-HJKMNP-TV-Z]{8}$/;
var PLUGIN_TOOL_NAME = /^[A-Za-z0-9_-]{1,64}$/;
var PLUGIN_TOOL_NAME_MAX = 64;
var pluginToolName = (pluginId, name2) => `mcp__${pluginId}__${name2}`;
var PLUGIN_RESERVED_IDS = ["orcie", "browser"];
var PLUGIN_SECRET_NAME = /^[A-Z][A-Z0-9_]{0,63}$/;
var PLUGIN_HOOK_PATH = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
var PLUGIN_CLOUD_CALL_LIMITS = { perMinute: 60, mediaBytesPerDay: 50 * 1024 * 1024, bodyBytes: 1024 * 1024, mediaBytes: 10 * 1024 * 1024, pathChars: 512, queryKeys: 16 };
var PLUGIN_SETTINGS_LIMITS = { entries: 8, optionsMin: 2, optionsMax: 4, noticeChars: 200 };
var PLUGIN_SETTING_TYPES = ["choice", "audience", "secret"];
var PLUGIN_SETTING_NEEDS = ["cloud"];
var PLUGIN_CLOUD_PROVIDER = /^[a-z][a-z0-9-]{0,31}$/;
var pluginAuthorMessage = (id, version2, sha256Hex2) => `orcie-plugin-author/v1
${id}
${version2}
${sha256Hex2}`;
var pluginOrcieMessage = (id, version2, sha256Hex2, authorKey) => `orcie-plugin-verified/v1
${id}
${version2}
${sha256Hex2}
${authorKey}`;

// packages/server/src/adapters/gemini-rules.ts
var CODE_ASSIST = "https://cloudcode-pa.googleapis.com";
var GEMINI_MODELS = PROVIDERS["gemini"]?.models ?? [];
var isObj2 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var TOKEN = /^[\x21-\x7e]{20,4000}$/;
var PROJECT = /^[A-Za-z0-9._:-]{1,100}$/;
function parseGoogleCredential(stored) {
  let j;
  try {
    j = JSON.parse(stored);
  } catch {
    return void 0;
  }
  if (!isObj2(j) || j["kind"] !== "google") return void 0;
  const a = j["accessToken"], p = j["projectId"], r = j["refreshToken"], e = j["expiresAt"], m = j["email"];
  if (typeof a !== "string" || !TOKEN.test(a) || typeof p !== "string" || !PROJECT.test(p)) return void 0;
  return { accessToken: a, projectId: p, ...typeof r === "string" && TOKEN.test(r) ? { refreshToken: r } : {}, ...typeof e === "number" ? { expiresAt: e } : {}, ...typeof m === "string" && m.length <= 200 ? { email: m } : {} };
}

// packages/server/src/adapters/gemini-login.ts
var GEMINI_PROVIDER_ID = "gemini";
var AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
var TOKEN2 = "https://oauth2.googleapis.com/token";
var USERINFO = "https://www.googleapis.com/oauth2/v2/userinfo";
var REDIRECT = "https://codeassist.google.com/authcode";
var CLIENT_ID = "681255809395-oo8ft2oprdrnp9e3aqf6av3hmdib135j.apps.googleusercontent.com";
var CLIENT_SECRET = ["GOCSPX", "4uHgMPm-1o7Sk-geV6Cu5clXFsxl"].join("-");
var SCOPES = ["https://www.googleapis.com/auth/cloud-platform", "https://www.googleapis.com/auth/userinfo.email", "https://www.googleapis.com/auth/userinfo.profile"];
var CLIENT_METADATA = { ideType: "IDE_UNSPECIFIED", platform: "PLATFORM_UNSPECIFIED", pluginType: "GEMINI" };
var CODE = /^[A-Za-z0-9._~/+=-]{8,2000}$/;
var FLOW_TTL_MS = 10 * 6e4;
var REFRESH_BEFORE_MS = 5 * 6e4;
var isObj3 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var b64url2 = (b) => b.toString("base64url");
async function postJson(f, url3, token, body) {
  const r = await f(url3, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(2e4), headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  const text = await r.text().catch(() => "");
  let json2;
  try {
    json2 = JSON.parse(text);
  } catch {
    json2 = void 0;
  }
  return { status: r.status, json: json2 };
}
async function resolveProject(f, accessToken, base = CODE_ASSIST) {
  const load = await postJson(f, `${base}/v1internal:loadCodeAssist`, accessToken, { metadata: CLIENT_METADATA });
  if (load.status !== 200 || !isObj3(load.json)) return void 0;
  const have = load.json["cloudaicompanionProject"];
  if (load.json["currentTier"] && typeof have === "string") return have;
  const tiers = Array.isArray(load.json["allowedTiers"]) ? load.json["allowedTiers"] : [];
  const pick = tiers.find((t) => isObj3(t) && t["isDefault"] === true) ?? tiers[0];
  const tierId = typeof pick?.["id"] === "string" ? pick["id"] : "free-tier";
  let op = await postJson(f, `${base}/v1internal:onboardUser`, accessToken, { tierId, metadata: CLIENT_METADATA });
  for (let i = 0; i < 12 && op.status === 200 && isObj3(op.json) && op.json["done"] !== true && typeof op.json["name"] === "string"; i++) {
    await new Promise((r) => setTimeout(r, 2e3));
    const g = await f(`${base}/v1internal/${op.json["name"]}`, { redirect: "manual", signal: AbortSignal.timeout(2e4), headers: { authorization: `Bearer ${accessToken}` } });
    op = { status: g.status, json: await g.json().catch(() => void 0) };
  }
  const resp = isObj3(op.json) && isObj3(op.json["response"]) ? op.json["response"] : void 0;
  const proj = resp && isObj3(resp["cloudaicompanionProject"]) ? resp["cloudaicompanionProject"]["id"] : void 0;
  return typeof proj === "string" ? proj : typeof have === "string" ? have : void 0;
}
function createGeminiSignIns(o) {
  const f = o.fetch ?? fetch;
  const now = o.now ?? Date.now;
  const flows = /* @__PURE__ */ new Map();
  return {
    /** The link the owner opens. Starting again replaces the session's earlier flow. */
    start(sessionKey) {
      const verifier = b64url2(randomBytes2(32)), state = randomBytes2(32).toString("hex");
      for (const [k, v] of flows) if (v.until < now()) flows.delete(k);
      flows.set(sessionKey, { verifier, state, until: now() + FLOW_TTL_MS });
      const q = new URLSearchParams({
        client_id: CLIENT_ID,
        redirect_uri: REDIRECT,
        response_type: "code",
        access_type: "offline",
        scope: SCOPES.join(" "),
        code_challenge: b64url2(createHash2("sha256").update(verifier).digest()),
        code_challenge_method: "S256",
        state
      });
      return { url: `${o.hosts?.auth ?? AUTH}?${q}` };
    },
    async complete(sessionKey, rawCode) {
      const flow = flows.get(sessionKey);
      if (!flow || flow.until < now()) {
        flows.delete(sessionKey);
        return { ok: false, code: "no_flow" };
      }
      const code = rawCode.trim();
      if (!CODE.test(code)) return { ok: false, code: "bad_code" };
      flows.delete(sessionKey);
      let tok;
      try {
        const r = await f(o.hosts?.token ?? TOKEN2, {
          method: "POST",
          redirect: "manual",
          signal: AbortSignal.timeout(2e4),
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ code, client_id: CLIENT_ID, client_secret: CLIENT_SECRET, redirect_uri: REDIRECT, grant_type: "authorization_code", code_verifier: flow.verifier })
        });
        tok = r.status === 200 ? await r.json() : void 0;
      } catch {
        tok = void 0;
      }
      if (!isObj3(tok) || typeof tok["access_token"] !== "string") return { ok: false, code: "exchange_failed" };
      const projectId = await resolveProject(f, tok["access_token"], o.hosts?.codeAssist).catch(() => void 0);
      if (!projectId) return { ok: false, code: "no_project" };
      let email;
      try {
        const u = await f(o.hosts?.userinfo ?? USERINFO, { redirect: "manual", signal: AbortSignal.timeout(1e4), headers: { authorization: `Bearer ${tok["access_token"]}` } });
        const j = u.status === 200 ? await u.json() : void 0;
        if (isObj3(j) && typeof j["email"] === "string") email = j["email"];
      } catch {
      }
      const cred = {
        kind: "google",
        accessToken: tok["access_token"],
        projectId,
        ...typeof tok["refresh_token"] === "string" ? { refreshToken: tok["refresh_token"] } : {},
        ...typeof tok["expires_in"] === "number" ? { expiresAt: now() + tok["expires_in"] * 1e3 } : {},
        ...email ? { email } : {}
      };
      if (!parseGoogleCredential(JSON.stringify(cred))) return { ok: false, code: "exchange_failed" };
      o.credentials.put("provider", GEMINI_PROVIDER_ID, JSON.stringify(cred));
      return { ok: true, ...email ? { email } : {} };
    },
    cancel(sessionKey) {
      return flows.delete(sessionKey);
    }
  };
}

// packages/server/src/ports.ts
function resumeLabel(ms, now = Date.now()) {
  const iso = new Date(ms).toISOString();
  return ms - now < 20 * 36e5 ? `${iso.slice(11, 16)} UTC` : `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}
var ProviderTurnError = class extends Error {
  constructor(message, code, reason, resumeAt) {
    super(message);
    this.code = code;
    this.reason = reason;
    this.resumeAt = resumeAt;
  }
  code;
  reason;
  resumeAt;
};
var ContainersLeftRunning = class extends Error {
  constructor(stopped, left) {
    super(left === void 0 ? "Docker didn't list the agents' containers, so they may still be running" : `${left} agent container${left === 1 ? "" : "s"} didn't stop`);
    this.stopped = stopped;
    this.left = left;
    this.name = "ContainersLeftRunning";
  }
  stopped;
  left;
};

// packages/server/src/adapters/model-proxy.ts
var ANTHROPIC_API = "https://api.anthropic.com";
var MODEL_BODY_MAX = 32 * 1024 * 1024;
var MODEL_CALLS_PER_MINUTE = 300;
var MODEL_CONCURRENT_PER_AGENT = 8;
var MAX_OUTPUT_TOKENS = 128e3;
var FORWARD_HEADERS = ["content-type", "accept", "anthropic-version", "anthropic-beta"];
var OAUTH_BETA = "oauth-2025-04-20";
function allowedAnthropic(method, path) {
  if (method === "POST" && /^\/v1\/messages(\/count_tokens)?(\?beta=true)?$/.test(path)) return true;
  return method === "GET" && /^\/v1\/models(\/[A-Za-z0-9._-]{1,100})?(\?beta=true)?$/.test(path);
}
function allowedClaudeModel(hired, requested) {
  if (typeof requested !== "string" || !/^claude-[a-z0-9.-]{1,80}$/.test(requested)) return false;
  if (requested === hired) return true;
  const fam = (f) => requested.startsWith(`claude-${f}-`) || new RegExp(`^claude-[0-9.-]+-${f}(-|$)`).test(requested);
  return /^(sonnet|opus|haiku)$/.test(hired) && fam(hired) || fam("haiku");
}
var BODY_KEYS = [
  "context_management",
  "max_tokens",
  "messages",
  "metadata",
  "model",
  "output_config",
  "stream",
  "system",
  "thinking",
  "tool_choice",
  "tools",
  "temperature",
  "top_p",
  "top_k",
  "stop_sequences"
];
var CLIENT_BETAS = [
  "advanced-tool-use-2025-11-20",
  "claude-code-20250219",
  "context-management-2025-06-27",
  "effort-2025-11-24",
  "interleaved-thinking-2025-05-14",
  "mid-conversation-tool-changes-2026-07-01",
  "per-turn-control-2026-07-01",
  "structured-outputs-2025-12-15",
  "thinking-display-updates-2026-08-18",
  "thinking-token-count-2026-05-13"
];
var BLOCK_TYPES = [
  "text",
  "image",
  "document",
  "tool_use",
  "tool_result",
  "thinking",
  "redacted_thinking",
  "server_tool_use",
  "web_search_tool_result",
  "web_search_result",
  "tool_reference",
  "tool_addition",
  "tool_removal"
];
var TOOL_REFERENCE = "tool_reference";
var SOURCE_TYPES = ["base64", "text"];
var MAX_DEPTH = 32;
function contentRefusal(v, depth = 0, toolNames = /* @__PURE__ */ new Set(), inToolResult = false) {
  if (depth > MAX_DEPTH) return "content is nested too deep";
  if (typeof v === "string" || v === void 0 || v === null) return void 0;
  if (!Array.isArray(v)) return "content must be text or a list of blocks";
  for (const b of v) {
    if (typeof b !== "object" || b === null || Array.isArray(b)) return "a content block must be an object";
    const o = b;
    if (typeof o["type"] !== "string" || !BLOCK_TYPES.includes(o["type"])) return `content block ${String(o["type"]).slice(0, 40)} is not allowed through the platform`;
    if (o["type"] === TOOL_REFERENCE) {
      if (!inToolResult) return "a tool_reference is allowed only inside a tool_result";
      if (Object.keys(o).some((k) => k !== "type" && k !== "tool_name")) return "a tool_reference may hold only type and tool_name";
      if (typeof o["tool_name"] !== "string" || !toolNames.has(o["tool_name"])) return "a tool_reference must name a tool in this request";
      continue;
    }
    if (o["type"] === "tool_addition" || o["type"] === "tool_removal") {
      if (inToolResult) return "a tool change is not allowed inside a tool_result";
      if (Object.keys(o).some((k) => k !== "type" && k !== "tool")) return "a tool change may hold only type and tool";
      const t = o["tool"];
      if (typeof t !== "object" || t === null || Array.isArray(t)) return "a tool change must hold a tool";
      const tt = t;
      if (tt["type"] !== "tool_reference") return "a tool change must hold a tool_reference";
      if (Object.keys(tt).some((k) => k !== "type" && k !== "name")) return "a tool change's tool may hold only type and name";
      if (typeof tt["name"] !== "string" || !toolNames.has(tt["name"])) return "a tool change must name a tool in this request";
      continue;
    }
    if (o["source"] !== void 0) {
      const st = typeof o["source"] === "object" && o["source"] !== null ? o["source"]["type"] : void 0;
      if (typeof st !== "string" || !SOURCE_TYPES.includes(st)) return `a ${o["type"]} source of type ${String(st).slice(0, 40)} is not allowed through the platform`;
    }
    const inner = contentRefusal(o["content"], depth + 1, toolNames, o["type"] === "tool_result");
    if (inner) return inner;
  }
  return void 0;
}
var WEB_SEARCH_TOOL = /^web_search_\d{8}$/;
var DROPPED_BETAS = [/^fallback-credit-\d{4}-\d{2}-\d{2}$/i, /^redact-thinking-\d{4}-\d{2}-\d{2}$/i];
var knownDrop = (b) => DROPPED_BETAS.some((r) => r.test(b));
var dropped = (b) => !CLIENT_BETAS.includes(b);
var betaList = (headers) => {
  const h = typeof headers === "object" && headers !== null ? headers["anthropic-beta"] : void 0;
  return typeof h === "string" ? h.split(",").map((x) => x.trim()).filter(Boolean) : [];
};
var BETA_SHAPE = /^[a-z][a-z0-9-]{0,48}-\d{4}-\d{2}-\d{2}$/;
function betaName(b) {
  return BETA_SHAPE.test(b) ? b : "(a malformed name)";
}
function droppedBetas(headers) {
  return betaList(headers).filter(dropped).map((b) => betaName(b.toLowerCase()));
}
function unknownBetas(headers) {
  return betaList(headers).filter((b) => dropped(b) && !knownDrop(b)).map((b) => betaName(b.toLowerCase()));
}
function betaRefusal(header) {
  if (header === void 0) return void 0;
  if (typeof header !== "string") return "bad anthropic-beta";
  return void 0;
}
function bodyRefusal(hired, raw, web = false, modelOk = allowedClaudeModel) {
  let b;
  try {
    b = JSON.parse(Buffer.from(raw).toString("utf8"));
  } catch {
    return "the request body is not JSON";
  }
  if (typeof b !== "object" || b === null) return "the request body is not a JSON object";
  const o = b;
  const extra = Object.keys(o).find((k) => !BODY_KEYS.includes(k));
  if (extra !== void 0) return `request field ${extra.slice(0, 40)} is not allowed through the platform`;
  if (o["tools"] !== void 0) {
    if (!Array.isArray(o["tools"])) return "tools must be a list";
    for (const t of o["tools"]) {
      const type = typeof t === "object" && t !== null ? t["type"] : "bad";
      if (type === void 0 || type === "custom") continue;
      if (typeof type === "string" && WEB_SEARCH_TOOL.test(type)) {
        if (web) continue;
        return "web search is off for this turn";
      }
      return `tool type ${String(type).slice(0, 40)} is not allowed through the platform`;
    }
  }
  const toolNames = new Set(Array.isArray(o["tools"]) ? o["tools"].flatMap((t) => typeof t === "object" && t !== null && typeof t["name"] === "string" ? [t["name"]] : []) : []);
  if (o["messages"] !== void 0) {
    if (!Array.isArray(o["messages"])) return "messages must be a list";
    for (const m of o["messages"]) {
      if (typeof m !== "object" || m === null) return "a message must be an object";
      const why = contentRefusal(m["content"], 0, toolNames);
      if (why) return why;
    }
  }
  const sys = contentRefusal(o["system"]);
  if (sys) return sys;
  if (!modelOk(hired, o["model"])) return `model ${String(o["model"]).slice(0, 60)} is not this agent's model`;
  if (o["max_tokens"] !== void 0 && !(typeof o["max_tokens"] === "number" && Number.isInteger(o["max_tokens"]) && o["max_tokens"] > 0 && o["max_tokens"] <= MAX_OUTPUT_TOKENS)) return `max_tokens must be 1 to ${MAX_OUTPUT_TOKENS}`;
  return void 0;
}
async function readCapped(r, max) {
  if (Number(r.headers.get("content-length") ?? 0) > max) {
    await r.body?.cancel();
    return void 0;
  }
  const parts = [];
  let n2 = 0;
  for await (const c of r.body) {
    n2 += c.length;
    if (n2 > max) {
      await r.body?.cancel().catch(() => void 0);
      return void 0;
    }
    parts.push(c);
  }
  const buf = Buffer.concat(parts);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}
function upstreamHeaders(client, credential) {
  const out = {};
  const c = typeof client === "object" && client !== null ? client : {};
  for (const h of FORWARD_HEADERS) {
    const v = c[h];
    if (typeof v === "string" && v.length <= 2e3 && !/[\r\n\0]/.test(v)) out[h] = v;
  }
  if (out["anthropic-beta"] !== void 0) {
    const kept = out["anthropic-beta"].split(",").map((s) => s.trim()).filter((b) => b && !dropped(b));
    if (kept.length) out["anthropic-beta"] = kept.join(",");
    else delete out["anthropic-beta"];
  }
  if (credential.startsWith("sk-ant-oat")) {
    out["authorization"] = `Bearer ${credential}`;
    const betas = (out["anthropic-beta"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    if (!betas.includes(OAUTH_BETA)) betas.push(OAUTH_BETA);
    out["anthropic-beta"] = betas.join(",");
  } else out["x-api-key"] = credential;
  return out;
}
function anthropicRules(base = ANTHROPIC_API) {
  return {
    provider: "anthropic",
    allowed: allowedAnthropic,
    headerRefusal: (h) => betaRefusal(h?.["anthropic-beta"]),
    bodyRefusal: (hired, raw, web) => bodyRefusal(hired, raw, web),
    upstream: (path, client, credential) => ({ url: `${base}${path}`, headers: upstreamHeaders(client, credential) })
  };
}
var OPENROUTER_KEY = /^sk-or-v1-[A-Za-z0-9_-]{20,200}$/;
var DEEPSEEK_KEY = /^sk-[A-Za-z0-9]{24,40}$/;
function capOutput(raw, n2) {
  let b;
  try {
    b = JSON.parse(Buffer.from(raw).toString("utf8"));
  } catch {
    return raw;
  }
  if (typeof b !== "object" || b === null || Array.isArray(b)) return raw;
  const o = b;
  for (const k of ["max_tokens", "max_output_tokens", "max_completion_tokens"]) if (k in o || k === "max_tokens") o[k] = typeof o[k] === "number" ? Math.min(o[k], n2) : n2;
  delete o["thinking"];
  const out = new TextEncoder().encode(JSON.stringify(o));
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
}
var lastOutcome = /* @__PURE__ */ new WeakMap();
function modelCallLine(f) {
  const ra = f.retryAfter && /^[0-9]{1,10}$/.test(f.retryAfter.trim()) ? Number(f.retryAfter.trim()) : f.retryAfter ? "set" : void 0;
  return JSON.stringify({ model_call: {
    agent: f.agentId,
    method: f.method,
    path: f.path.split("?")[0]?.slice(0, 80),
    phase: f.phase,
    ...f.status !== void 0 ? { status: f.status } : {},
    ...f.headersMs !== void 0 ? { headers_ms: f.headersMs } : {},
    ...f.totalMs !== void 0 ? { total_ms: f.totalMs } : {},
    ...f.retried !== void 0 ? { retried: f.retried } : {},
    ...f.bytes !== void 0 ? { bytes: f.bytes } : {},
    ...f.firstByteMs !== void 0 ? { first_byte_ms: f.firstByteMs } : {},
    ...f.lastByteMs !== void 0 ? { last_byte_ms: f.lastByteMs } : {},
    ...ra !== void 0 ? { retry_after: ra } : {}
  } });
}
function createModelLimiter(now = Date.now, perMinute = MODEL_CALLS_PER_MINUTE, concurrent = MODEL_CONCURRENT_PER_AGENT) {
  const recent = /* @__PURE__ */ new Map(), open = /* @__PURE__ */ new Map();
  return {
    take(agentId) {
      const t = now(), w = (recent.get(agentId) ?? []).filter((x) => t - x < 6e4);
      if (w.length >= perMinute || (open.get(agentId) ?? 0) >= concurrent) {
        recent.set(agentId, w);
        return false;
      }
      w.push(t);
      recent.set(agentId, w);
      open.set(agentId, (open.get(agentId) ?? 0) + 1);
      return true;
    },
    done(agentId) {
      open.set(agentId, Math.max(0, (open.get(agentId) ?? 1) - 1));
    }
  };
}
var COOLDOWN_DEFAULT_MS = 6e4;
var COOLDOWN_MAX_MS = 7 * 24 * 36e5;
var cooldownGens = 0;
function createProviderCooldown(now = Date.now) {
  const m = /* @__PURE__ */ new Map();
  const live = (key) => {
    const c = m.get(key);
    if (c && c.until > now()) return c;
    if (c) m.delete(key);
    return void 0;
  };
  return {
    until: (key) => live(key)?.until,
    gen: (key) => live(key)?.gen,
    trip(key, untilMs) {
      const c = live(key);
      if (c) {
        c.until = Math.max(c.until, untilMs);
        return { gen: c.gen, fresh: false };
      }
      const gen = ++cooldownGens;
      m.set(key, { until: untilMs, gen });
      return { gen, fresh: true };
    }
  };
}
function resetAt(h, now) {
  const at = (v, secondsAreDelta) => {
    const s = v?.trim();
    if (!s) return void 0;
    if (/^[0-9]{1,12}(\.[0-9]+)?$/.test(s)) {
      const n2 = Number(s);
      return secondsAreDelta || n2 < 1e9 ? now + n2 * 1e3 : n2 * 1e3;
    }
    const t = Date.parse(s);
    return Number.isFinite(t) ? t : void 0;
  };
  const cap = (t) => Math.min(t, now + COOLDOWN_MAX_MS);
  const retry = at(h.get("retry-after"), true);
  if (retry !== void 0 && retry > now) return cap(retry);
  const named = [];
  if (h.get("anthropic-ratelimit-unified-status")?.trim().toLowerCase() === "rejected") named.push(at(h.get("anthropic-ratelimit-unified-reset"), false));
  for (const k of ["anthropic-ratelimit-requests-reset", "anthropic-ratelimit-tokens-reset", "anthropic-ratelimit-input-tokens-reset", "anthropic-ratelimit-output-tokens-reset", "x-ratelimit-reset-requests", "x-ratelimit-reset-tokens"]) {
    const v = h.get(k);
    const dur = v && /^([0-9]+(\.[0-9]+)?(ms|h|m|s))+$/.test(v.trim()) ? durationMs(v.trim()) : void 0;
    named.push(dur !== void 0 ? now + dur : at(v, false));
  }
  const ok = named.filter((t) => t !== void 0 && t > now);
  return cap(ok.length ? Math.max(...ok) : now + COOLDOWN_DEFAULT_MS);
}
function durationMs(s) {
  let ms = 0;
  for (const [, n2, u] of s.matchAll(/([0-9]+(?:\.[0-9]+)?)(ms|h|m|s)/g)) ms += Number(n2) * { h: 36e5, m: 6e4, s: 1e3, ms: 1 }[u];
  return ms;
}
async function proxyModelCall(d, l, signal) {
  const auth = { Authorization: `Bearer ${d.agentToken}` };
  const started = Date.now();
  const reply = async (status2, type, body) => {
    await d.fetch(`${d.base}/modelresponse/${l.id}`, { method: "POST", headers: { ...auth, "x-orcie-status": String(status2), "x-orcie-content-type": type }, body, signal, ...body && typeof body !== "string" ? { duplex: "half" } : {} }).then((r) => r.body?.cancel(), () => void 0);
  };
  const refuse2 = async (status2, message) => {
    d.audit?.(d.agentId, `refused ${status2} ${l.method} ${l.path.split("?")[0]?.slice(0, 120)}: ${message}`);
    await reply(status2, "application/json", JSON.stringify({ type: "error", error: { type: status2 === 429 ? "rate_limit_error" : "permission_error", message } }));
  };
  if (!/^[0-9a-f]{24}$/.test(l.id)) {
    d.audit?.(d.agentId, "refused: a model_request with a malformed id");
    return;
  }
  if (l.provider !== d.rules.provider) return refuse2(403, `this agent's provider is ${{ anthropic: "Anthropic", openai: "OpenAI", gemini: "Gemini" }[d.rules.provider]}`);
  if (!d.rules.allowed(l.method, l.path)) return refuse2(403, `${l.method} ${l.path.split("?")[0]?.slice(0, 80)} is not allowed through the platform`);
  if (typeof l.length === "number" && l.length > MODEL_BODY_MAX) return refuse2(413, "request too large");
  const hdr = d.rules.headerRefusal(typeof l.headers === "object" && l.headers !== null ? l.headers : void 0);
  if (hdr) return refuse2(403, hdr);
  if (d.rules.provider === "anthropic") for (const n2 of unknownBetas(l.headers)) d.betaDropped?.(d.agentId, n2);
  const credential = await d.credential();
  if (!credential) return refuse2(503, "the provider is not signed in");
  const target = d.rules.upstream(l.path, l.headers, credential);
  if ("refused" in target) return refuse2(503, target.refused);
  const ck = d.cooldownKey ?? "", cooled = d.cooldown?.until(ck);
  if (cooled !== void 0) {
    const message = `the provider's usage limit was reached; it resumes at ${resumeLabel(cooled)}`;
    d.onUpstreamStatus?.(429, cooled);
    d.audit?.(d.agentId, `refused 429 ${l.method} ${l.path.split("?")[0]?.slice(0, 120)}: ${message}`, `429:${d.cooldown.gen(ck)}`);
    return reply(429, "application/json", JSON.stringify({ type: "error", error: { type: "rate_limit_error", message } }));
  }
  if (!d.limiter.take(d.agentId)) return refuse2(429, "too many model calls from this agent; slow down");
  const prev = lastOutcome.get(d.limiter)?.get(d.agentId);
  const retried = prev !== void 0 && prev.path === l.path.split("?")[0] && (prev.status >= 429 || prev.status === 0);
  const note = (phase, extra = {}) => d.log?.(modelCallLine({ agentId: d.agentId, method: l.method, path: l.path, phase, retried, ...phase === "start" ? {} : { totalMs: Date.now() - started }, ...extra }));
  const remember = (status2) => {
    let m = lastOutcome.get(d.limiter);
    if (!m) lastOutcome.set(d.limiter, m = /* @__PURE__ */ new Map());
    m.set(d.agentId, { path: l.path.split("?")[0] ?? "", status: status2 });
  };
  note("start");
  try {
    let body;
    if (l.method === "POST") {
      const b = await d.fetch(`${d.base}/modelbody/${l.id}`, { headers: auth, signal });
      if (!b.ok) {
        await b.body?.cancel();
        return refuse2(502, "the request body could not be read");
      }
      body = await readCapped(b, MODEL_BODY_MAX);
      if (!body) return refuse2(413, "request too large");
      const why = d.rules.bodyRefusal(d.hiredModel, body, d.webAllowed(), l.path);
      if (why) return refuse2(403, why);
      if (d.rules.rewrite) body = d.rules.rewrite(body, l.path, credential);
      if (d.maxTokens !== void 0) body = capOutput(body, d.maxTokens);
    }
    let up2;
    try {
      up2 = await (d.upstreamFetch ?? d.fetch)(target.url, { method: l.method, headers: target.headers, ...body ? { body } : {}, redirect: "manual", signal });
    } catch (e) {
      remember(0);
      note("failed", { status: 0 });
      if (signal.aborted) return;
      d.onUnreachable?.();
      return refuse2(502, "the provider could not be reached");
    }
    if (up2.status >= 300 && up2.status < 400) {
      await up2.body?.cancel();
      return refuse2(502, "the provider answered with a redirect, which is refused");
    }
    const gone = droppedBetas(l.headers);
    const resume = up2.status === 429 ? resetAt(up2.headers, Date.now()) : void 0;
    const tripped = resume !== void 0 ? d.cooldown?.trip(ck, resume) : void 0;
    d.audit?.(d.agentId, `${l.method} ${l.path.split("?")[0]} ${up2.status} ${Date.now() - started}ms${gone.length ? ` (dropped beta ${gone.join(",")})` : ""}`, ...tripped ? [`429:${tripped.gen}`] : []);
    const headersMs = Date.now() - started, retryAfter = up2.headers.get("retry-after");
    remember(up2.status);
    if (resume !== void 0) d.onUpstreamStatus?.(up2.status, d.cooldown?.until(ck) ?? resume);
    else d.onUpstreamStatus?.(up2.status);
    let bytes = 0, firstByteMs, lastByteMs;
    const shaped = up2.body && up2.ok && d.rules.transformResponse ? up2.body.pipeThrough(d.rules.transformResponse(l.path)) : up2.body;
    const counted = shaped ? shaped.pipeThrough(new TransformStream({ transform(c, ctl) {
      bytes += c.byteLength;
      const t = Date.now() - started;
      firstByteMs ??= t;
      lastByteMs = t;
      ctl.enqueue(c);
    } })) : null;
    await reply(up2.status, up2.headers.get("content-type") ?? "application/json", counted);
    note(signal.aborted ? "failed" : "done", { status: up2.status, headersMs, retryAfter, bytes, ...firstByteMs !== void 0 ? { firstByteMs } : {}, ...lastByteMs !== void 0 ? { lastByteMs } : {} });
  } finally {
    d.limiter.done(d.agentId);
  }
}

// packages/server/src/domain/memory-block.ts
var STOP = new Set(`a an and are as at be been but by can could did do does for from had has have how i if in into is it its just me my no not now of on or our please so that the their them then there these they this to too up us was we were what when where which who why will with would you your yes ok okay again also any all some get got let lets one`.split(/\s+/));

// packages/server/src/domain/turns.ts
var NO_REPLY = "NO_REPLY";
var ROOM_WAKE_RULE = `Reply as a normal chat message, or exactly ${NO_REPLY} if you have nothing to add: a post needs a result, a link to your work or a blocking question; never noted, thanks or a restated plan; one post per result, at most 5 lines.`;
var TURN_IMAGE_BYTES = 5 * 1024 * 1024;
var RESTRICTED_UNSUPPORTED = "this agent's software is too old for shared agents, update it first";

// packages/server/src/adapters/claude-provider.ts
import { spawn } from "node:child_process";
import { Readable } from "node:stream";

// packages/server/src/adapters/platform.ts
import { chmodSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { posix, win32 } from "node:path";

// packages/relay/src/frames.ts
var MAX_FRAME = 256 * 1024;
var DATA_CHUNK = 64 * 1024;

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
    step2: (cmd2, mac) => `Not linked yet? On the machine Orcie runs on, run ${cmd2} (on a Mac, ${mac}) and open the cloud link it prints.`
  },
  "zh-CN": {
    title: "Orcie \u672A\u8FDE\u63A5",
    off: "\u8FD9\u4E2A Orcie \u5DF2\u5173\u8054\uFF0C\u4F46\u5B83\u7684\u4E91\u7AEF\u8BBF\u95EE\u5DF2\u5173\u95ED\u3002",
    never: "\u8FD9\u4E2A Orcie \u5DF2\u5173\u8054\uFF0C\u4F46\u8FD8\u6CA1\u6709\u8FDE\u63A5\u8FC7\u4E91\u7AEF\u3002",
    offline: "\u8FD9\u4E2A Orcie \u73B0\u5728\u672A\u8FDE\u63A5\uFF0C\u53EF\u80FD\u5DF2\u5173\u673A\u6216\u79BB\u7EBF\u3002",
    seen: (d) => `\u6700\u8FD1\u4E00\u6B21\u5728\u7EBF\uFF1A${d}\u3002`,
    owner: "\u5982\u679C\u8FD9\u662F\u4F60\u7684 Orcie\uFF0C\u6309\u4EE5\u4E0B\u6B65\u9AA4\u8FDE\u63A5\uFF1A",
    step1: "\u5728\u4F60\u81EA\u5DF1\u7684\u7F51\u7EDC\u4E2D\u6253\u5F00 Orcie\uFF0C\u8FDB\u5165\u201C\u8BBE\u7F6E\u201D>\u201C\u8FDE\u63A5\u201D>\u201CAutomapal \u4E91\u201D\uFF0C\u70B9\u51FB\u201C\u5411\u4E91\u7AEF\u516C\u5F00\u201D\u3002",
    step2: (cmd2, mac) => `\u8FD8\u6CA1\u6709\u5173\u8054\uFF1F\u5728\u8FD0\u884C Orcie \u7684\u673A\u5668\u4E0A\u8FD0\u884C ${cmd2}\uFF08Mac \u4E0A\u8FD0\u884C ${mac}\uFF09\uFF0C\u7136\u540E\u6253\u5F00\u5B83\u663E\u793A\u7684\u4E91\u7AEF\u94FE\u63A5\u3002`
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
function offlinePage(kind2, lang, lastSeen) {
  const t = T[lang];
  const cmd2 = "<code>sudo orcie setup --server</code>";
  const mac = "<code>orcie connect</code>";
  const seen = kind2 === "offline" && lastSeen !== void 0 && Number.isFinite(lastSeen) && lastSeen > 0 ? `<p class="seen">${esc(t.seen(seenDay(lastSeen, lang)))}</p>` : "";
  const steps = kind2 === "off" ? `<li>${esc(t.step1)}</li>` : `<li>${esc(t.step1)}</li><li>${esc(t.step2("\0", "")).replace("\0", cmd2).replace("", mac)}</li>`;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(t.title)}</title><style>${CSS}</style></head><body><main><h1>${esc(t.title)}</h1><p>${esc(t[kind2])}</p>${seen}<p>${esc(t.owner)}</p><ol>${steps}</ol></main></body></html>`;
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
  run: (cmd2, args, env) => execFileSync(cmd2, [...args], { encoding: "utf8", windowsHide: true, timeout: 15e3, maxBuffer: 1 << 20, ...env ? { env: { ...process.env, ...env } } : {} }),
  env: process.env
};
var isWin = (p = hostPlatform) => p.os === "win32";
var TRUSTED = /* @__PURE__ */ new Set(["SY", "S-1-5-18", "BA", "S-1-5-32-544", "OW", "S-1-3-4"]);
var TRUSTED_OWNERS = /* @__PURE__ */ new Set(["SY", "S-1-5-18", "BA", "S-1-5-32-544"]);
function parseDacl(sddl) {
  const owner = /O:([A-Z]{2}|S-1-[0-9-]+)/.exec(sddl)?.[1];
  const d = sddl.indexOf("D:");
  if (d < 0) return void 0;
  const dacl = sddl.slice(d + 2).replace(/S:.*$/, "");
  const aces = [];
  for (const m of dacl.matchAll(/\(([^)]*)\)/g)) {
    const f = m[1].split(";");
    if (f.length < 6) return void 0;
    aces.push({ type: f[0], rights: f[2], sid: f[5] });
  }
  return { ...owner ? { owner } : {}, aces };
}
function daclIsPrivate(sddl, userSid2) {
  const d = parseDacl(sddl);
  if (!d || /D:[A-Z]*NO_ACCESS_CONTROL/.test(sddl)) return false;
  const ownerOk = d.owner !== void 0 && (TRUSTED_OWNERS.has(d.owner) || userSid2 !== void 0 && d.owner === userSid2);
  if (!ownerOk) return false;
  for (const a of d.aces) {
    if (a.type !== "A" && a.type !== "OA") continue;
    if (a.rights === "") continue;
    if (TRUSTED.has(a.sid) || a.sid === d.owner || userSid2 !== void 0 && a.sid === userSid2) continue;
    return false;
  }
  return true;
}
var sidCache = /* @__PURE__ */ new WeakMap();
function userSid(p) {
  const hit = sidCache.get(p);
  if (hit) return hit;
  const sid = /"(S-1-5-[0-9-]+)"\s*$/m.exec(p.run("whoami", ["/user", "/fo", "csv", "/nh"]))?.[1];
  if (!sid) throw new Error("could not read this Windows user's SID");
  sidCache.set(p, sid);
  return sid;
}
function readSddl(path, p) {
  return p.run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "(Get-Acl -LiteralPath $env:ORCIE_ACL_PATH).Sddl"], { ORCIE_ACL_PATH: path }).trim();
}
var aclCache = /* @__PURE__ */ new Map();
var ACL_TTL_MS = 6e4;
function isPrivate(path, p = hostPlatform, st = statSync(path)) {
  if (!isWin(p)) return (st.mode & 63) === 0;
  const key = `${st.ctimeMs}:${st.mtimeMs}:${st.size}`;
  const hit = aclCache.get(path);
  if (hit && hit.key === key && Date.now() - hit.at < ACL_TTL_MS) return hit.ok;
  let ok = false;
  try {
    ok = daclIsPrivate(readSddl(path, p), userSid(p));
  } catch {
    ok = false;
  }
  aclCache.set(path, { key, ok, at: Date.now() });
  return ok;
}
function makePrivate(path, p = hostPlatform, o = {}) {
  if (!isWin(p)) {
    chmodSync(path, o.dir ? 448 : 384);
    return;
  }
  const grant = o.dir ? `*${userSid(p)}:(OI)(CI)F` : `*${userSid(p)}:F`;
  p.run("icacls", [path, "/inheritance:r", "/grant:r", grant, "/Q"]);
  p.run("icacls", [path, "/remove:g", "*S-1-1-0", "*S-1-5-32-545", "*S-1-5-11", "/Q"]);
  aclCache.delete(path);
}
var POSIX_HOST_PATH = /^\/[^:,\0\r\n]*$/;
var WIN_HOST_PATH = /^[A-Za-z]:[\\/][^:,\0\r\n]*$/;
function hostPathOk(path, p = hostPlatform) {
  if (POSIX_HOST_PATH.test(path)) return !path.split("/").includes("..");
  if (isWin(p) && WIN_HOST_PATH.test(path)) return !path.split(/[\\/]/).includes("..");
  return false;
}
function findOnPath(name2, l, extra = []) {
  if (l.os === "win32") {
    const exts = (l.pathext ?? ".COM;.EXE;.BAT;.CMD").split(";").filter((e) => /^\.[A-Za-z0-9]+$/.test(e));
    const names = win32.extname(name2) ? [name2] : exts.map((e) => name2 + e.toLowerCase());
    const dirs2 = [...l.path.split(";").filter((d) => d !== "" && win32.isAbsolute(d) && /^([A-Za-z]:\\|\\\\)/.test(d)), ...extra];
    for (const d of dirs2) for (const n2 of names) {
      const p = win32.join(d, n2);
      if (l.exists(p)) return p;
    }
    return void 0;
  }
  const dirs = [...l.path.split(posix.delimiter).filter((d) => d !== "" && posix.isAbsolute(d)), ...extra];
  for (const d of dirs) {
    const p = posix.join(d, name2);
    if (l.exists(p)) return p;
  }
  return void 0;
}
var CMD_SAFE_ARG = /^[A-Za-z0-9@._\/:=+,-]+$/;
function spawnPlan(cmd2, args, os, resolve5) {
  if (os !== "win32") return { cmd: cmd2, args, shell: false };
  const full = win32.isAbsolute(cmd2) ? cmd2 : resolve5(cmd2) ?? cmd2;
  if (!/\.(cmd|bat)$/i.test(full)) return { cmd: full, args, shell: false };
  if (/["%!^&|<>\r\n]/.test(full) || !args.every((a) => CMD_SAFE_ARG.test(a))) return void 0;
  return { cmd: `"${full}"`, args, shell: true };
}
var WIN_CHILD_ENV = [
  "SystemRoot",
  "SystemDrive",
  "windir",
  "ComSpec",
  "PATHEXT",
  "USERPROFILE",
  "APPDATA",
  "LOCALAPPDATA",
  "TEMP",
  "TMP",
  "ProgramFiles",
  "ProgramFiles(x86)",
  "ProgramData"
];
function childEnv(src, os = hostPlatform.os) {
  const keys = ["PATH", "HOME", ...os === "win32" ? WIN_CHILD_ENV : []];
  const out = {};
  for (const k of keys) {
    const v = src[k] ?? (os === "win32" ? lookupCaseless(src, k) : void 0);
    if (v !== void 0 && v !== "") out[k] = v;
  }
  if (out["PATH"] === void 0) out["PATH"] = "";
  return out;
}
var lookupCaseless = (src, k) => {
  const u = k.toUpperCase();
  for (const [n2, v] of Object.entries(src)) if (n2.toUpperCase() === u) return v;
  return void 0;
};
function launcherSpawn(launcher, args, os = hostPlatform.os, execPath = process.execPath) {
  return os === "win32" ? { cmd: execPath, args: ["--no-warnings", launcher, ...args] } : { cmd: launcher, args: [...args] };
}
function openUrlCommand(url3, os = hostPlatform.os, env = hostPlatform.env) {
  let href;
  try {
    const u = new URL(url3);
    if (u.protocol !== "http:" && u.protocol !== "https:") return void 0;
    href = u.href;
  } catch {
    return void 0;
  }
  if (/[\s"\u0000-\u001f\u007f]/.test(href)) return void 0;
  if (os === "darwin") return { cmd: "open", args: [href] };
  if (os === "win32") {
    const root2 = env["SystemRoot"] ?? env["SYSTEMROOT"];
    if (!root2 || !/^[A-Za-z]:\\/.test(root2)) return void 0;
    return { cmd: win32.join(root2, "System32", "rundll32.exe"), args: ["url.dll,FileProtocolHandler", href] };
  }
  return { cmd: "xdg-open", args: [href] };
}
function dockerMountKey(p, os = hostPlatform.os) {
  if (os !== "win32") return p.replace(/\/+$/, "") || "/";
  let s = p.replace(/\\/g, "/");
  const m = /^(?:\/run\/desktop\/mnt\/host|\/mnt\/host|\/host_mnt)?\/([A-Za-z])(\/.*)?$/.exec(s);
  if (m) s = `${m[1]}:${m[2] ?? "/"}`;
  s = s.replace(/^([A-Za-z]):(?!\/)/, "$1:/");
  return s.toLowerCase().replace(/\/+$/, "").replace(/^([a-z]:)$/, "$1/");
}

// packages/server/src/adapters/docker-probe.ts
import { randomBytes as randomBytes3 } from "node:crypto";
var PROBE_LABEL_KEY = "orcie.probe";
var PROBE_LABEL = `${PROBE_LABEL_KEY}=1`;
function probeName() {
  return `orcie-probe-${randomBytes3(6).toString("hex")}`;
}
function probeArgs(name2, rest2) {
  return ["run", "--rm", "--name", name2, "--label", PROBE_LABEL, ...rest2];
}
async function runProbe(run2, rest2, rm = run2) {
  const name2 = probeName();
  let r;
  try {
    r = await run2(probeArgs(name2, rest2));
  } catch (e) {
    await rm(["rm", "-f", name2]).catch(() => void 0);
    throw e;
  }
  if (r.code !== 0) await rm(["rm", "-f", name2]).catch(() => void 0);
  return r;
}

// packages/server/src/domain/scrub-tokens.ts
var PATTERNS = [
  [/\bsk-ant-[A-Za-z0-9_-]{16,}/g, "[token:anthropic]"],
  [/\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,}/g, "[token:openai]"],
  [/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/g, "[token:github]"],
  [/\bgithub_pat_[A-Za-z0-9_]{40,}\b/g, "[token:github]"],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/g, "[token:slack]"],
  [/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, "[token:aws]"],
  [/\bAIza[0-9A-Za-z_-]{35}\b/g, "[token:google]"],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, "[token:jwt]"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, "[private key]"],
  [/\b(Bearer|Basic|token)\s+[A-Za-z0-9._~+/=-]{16,}/gi, "$1 [token]"],
  // Platform agent and hook tokens are exactly 48 or 64 hex characters. Only those lengths: a 40-character git commit hash
  // (and anything else of another length) stays readable (QA).
  [/\b(?:[0-9a-f]{64}|[0-9a-f]{48})\b/gi, "[token:hex]"]
];
var CREDENTIAL = PATTERNS.filter(([, to]) => to !== "[token:hex]" && to !== "$1 [token]").map(([re, to]) => [new RegExp(re.source, re.flags.replace("g", "")), to.replace(/^\[(?:token:)?|\]$/g, "")]).concat([[/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{16,}/i, "bearer"]]);

// packages/server/src/domain/activity.ts
var CONNECTOR_PROVIDERS = /* @__PURE__ */ new Set(["claude", "openai", "gemini"]);
var HOST = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;
var safeHost = (h) => typeof h === "string" && HOST.test(h) ? h.toLowerCase() : void 0;

// packages/server/src/domain/provider-accounts.ts
var DEFAULT_ACCOUNT_ID = "default";
function accountCredentialName(providerId, accountId) {
  const name2 = accountId === DEFAULT_ACCOUNT_ID ? providerId : `${providerId}--${accountId}`;
  if (!isValidId(name2)) throw new Error("invalid credential name");
  return name2;
}
var scopedViews = /* @__PURE__ */ new WeakMap();
function accountCredentials(base, accountId) {
  if (!accountId || accountId === DEFAULT_ACCOUNT_ID) return base;
  let m = scopedViews.get(base);
  if (!m) {
    m = /* @__PURE__ */ new Map();
    scopedViews.set(base, m);
  }
  let v = m.get(accountId);
  if (!v) {
    const map = (kind2, name2) => kind2 === "provider" ? accountCredentialName(name2, accountId) : name2;
    v = { put: (k, n2, s) => base.put(k, map(k, n2), s), get: (k, n2) => base.get(k, map(k, n2)), remove: (k, n2) => base.remove(k, map(k, n2)), list: (k) => base.list(k) };
    m.set(accountId, v);
  }
  return v;
}

// packages/server/src/adapters/claude-provider.ts
var TOOL_USE_ID = /^[A-Za-z0-9_-]{1,64}$/;
var CLAUDE_PROVIDER_ID = "claude";
var MAX_LINE_BYTES = 1024 * 1024;
var MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,119}$/;
var SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9-]{0,63}$/;
var cleanPastedToken = (raw) => {
  const t = normalizeClaudeToken(raw);
  return isClaudeToken(t) ? t : void 0;
};
var ANSI = String.raw`(?:\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[(-+][ -~]|\x1b[@-Z\\-_])`;
var WRAP = String.raw`(?:${ANSI}*[ \t]*\r*\n[ \t]*${ANSI}*[A-Za-z0-9_-]+(?=${ANSI}*[ \t]*(?:\r|\n|$)))*`;
var STYLED = (chars) => [...chars].map((c, i) => `${i ? `${ANSI}*` : ""}${c}`).join("");
var STYLED_WRAP = String.raw`(?:${ANSI}*[ \t]*\r*\n[ \t]*(?:${ANSI}*[A-Za-z0-9_-])+(?=${ANSI}*[ \t]*(?:\r|\n|$)))*`;
var REDACT = new RegExp(String.raw`${STYLED("sk-ant-")}(?:${ANSI}*[A-Za-z0-9_-]){20,}${STYLED_WRAP}`, "g");
var redactTokens = (text) => text.replace(REDACT, "sk-ant-\u2026(hidden)");
var CLI_WORDS = /* @__PURE__ */ new Set(["Done", "Success"]);
var extractToken = (output) => {
  const m = new RegExp(String.raw`sk-ant-[A-Za-z0-9_-]+${WRAP}`).exec(output.replace(new RegExp(ANSI, "g"), ""));
  if (!m) return void 0;
  const t = normalizeClaudeToken(m[0]);
  const lines = m[0].split("\n"), last = lines[lines.length - 1].trim(), before = normalizeClaudeToken(lines.slice(0, -1).join(""));
  if (lines.length > 1 && CLI_WORDS.has(last) && isClaudeToken(before)) return before;
  return isClaudeToken(t) ? t : void 0;
};
var ANSI_ALL = new RegExp(ANSI, "g");
var ANSI_CUT = /\x1b(?:\[[0-?]*[ -/]*|\][^\x07\x1b]*\x1b?|[(-+])?$/;
var mayContinueToken = (tail) => {
  const lines = tail.replace(ANSI_ALL, "").replace(ANSI_CUT, "").replace(/\r/g, "").split("\n").map((l) => l.replace(/^[ \t]+|[ \t]+$/g, ""));
  if (!/^sk-ant[A-Za-z0-9_-]*$/.test(lines[0])) return false;
  return lines.every((l, i) => i === 0 || (i === lines.length - 1 ? /^[A-Za-z0-9_-]*$/ : /^[A-Za-z0-9_-]+$/).test(l));
};
function signInCommand(o) {
  if (o.claudeBin) return { cmd: o.claudeBin, args: ["setup-token"] };
  if (o.image) return { cmd: o.dockerBin ?? "docker", args: ["run", "--rm", "--name", probeName(), "--label", PROBE_LABEL, "-it", "--cap-drop=ALL", "--security-opt=no-new-privileges", "--log-driver=none", "--entrypoint", "claude", o.image, "setup-token"] };
  return void 0;
}
var signInImage = (st, buildAgentImage) => st && st.mode === "docker" ? st.image.startsWith("orcie-agent:") ? buildAgentImage : st.image : void 0;
function claudeSignInPlan(o) {
  const plan = o.paste ? void 0 : signInCommand({ ...o.claudeBin ? { claudeBin: o.claudeBin } : {}, ...o.dockerBin ? { dockerBin: o.dockerBin } : {}, ...o.image ? { image: o.image } : {} });
  return {
    ...plan ? { signInCmd: plan } : {},
    skipRun: !plan,
    ...!o.paste && !o.claudeBin && plan ? { notice: "The Claude CLI is not on this computer: signing in with the one inside the agent image." } : {}
  };
}
function extraBinDirs(env, nodeDir) {
  const home = env["SUDO_USER"] && env["SUDO_USER"] !== "root" ? `/home/${env["SUDO_USER"]}` : env["HOME"];
  return [
    ...home ? [`${home}/.local/bin`, `${home}/.claude/local`, `${home}/.npm-global/bin`] : [],
    "/usr/local/bin",
    "/usr/bin",
    "/bin",
    "/opt/homebrew/bin",
    "/snap/bin",
    nodeDir
  ];
}
function locateBin(name2, o) {
  if (o.override && o.exists(o.override)) return o.override;
  return findOnPath(name2, { os: process.platform, path: o.env["PATH"] ?? "", exists: o.exists }, extraBinDirs(o.env, o.nodeDir));
}
var runCliSignIn = (c = { cmd: "claude", args: ["setup-token"] }) => new Promise((resolve5, reject) => {
  const child = spawn(c.cmd, c.args, { stdio: ["inherit", "pipe", "inherit"] });
  let out = "";
  let pending = "";
  let cut = "";
  const echo = (text) => {
    process.stdout.write(redactTokens(text));
  };
  child.stdout.on("data", (d) => {
    const raw = d.toString();
    out += raw;
    let s = cut + raw;
    const c2 = ANSI_CUT.exec(s);
    cut = c2 ? c2[0] : "";
    if (cut) s = s.slice(0, -cut.length);
    pending += s.replace(ANSI_ALL, "");
    const at = pending.lastIndexOf("sk-ant");
    let keep = "";
    if (at >= 0) {
      if (mayContinueToken(pending.slice(at))) {
        keep = pending.slice(at);
        pending = pending.slice(0, at);
      }
    } else for (let k = 5; k >= 1; k--) if (pending.endsWith("sk-ant".slice(0, k))) {
      keep = pending.slice(-k);
      pending = pending.slice(0, -k);
      break;
    }
    if (pending) echo(pending);
    pending = keep;
  });
  child.on("error", reject);
  child.on("close", (code) => {
    pending += cut.replace(ANSI_ALL, "");
    cut = "";
    if (pending) echo(pending);
    pending = "";
    return code === 0 ? resolve5(out) : reject(new Error(`claude sign-in exited with code ${code}`));
  });
});
function createClaudeProvider(opts) {
  const doFetch = opts.fetch ?? fetch;
  const limiter = createModelLimiter(), cooldown = opts.cooldown ?? createProviderCooldown();
  return {
    id: CLAUDE_PROVIDER_ID,
    async signIn() {
      let found;
      let failure;
      try {
        found = extractToken(await (opts.runSignIn ?? (() => runCliSignIn(opts.signInCmd)))());
      } catch (e) {
        failure = e;
      }
      let token = found;
      if (!token && opts.askToken) {
        const raw = await opts.askToken();
        const pasted = raw === void 0 ? void 0 : cleanPastedToken(raw);
        if (raw !== void 0 && pasted === void 0) throw new Error(`that is not a Claude token. ${CLAUDE_TOKEN_HINT}`);
        token = pasted;
      }
      if (!token) throw failure instanceof Error ? failure : new Error("sign-in finished but no token was found in its output");
      opts.credentials.put("provider", CLAUDE_PROVIDER_ID, token);
    },
    async checkLogin() {
      return opts.credentials.get("provider", CLAUDE_PROVIDER_ID) ? "ok" : "missing";
    },
    runTurn: (input) => runContainerTurn({
      providerId: CLAUDE_PROVIDER_ID,
      runtime: opts.runtime,
      agentToken: opts.agentToken,
      fetch: doFetch,
      limiter,
      cooldown,
      cooldownKey: opts.accountOf?.(input.agentId) ?? "",
      credential: () => accountCredentials(opts.credentials, opts.accountOf?.(input.agentId)).get("provider", CLAUDE_PROVIDER_ID),
      rules: anthropicRules(opts.modelUpstream),
      ...opts.modelAudit ? { modelAudit: opts.modelAudit } : {},
      ...opts.modelLog ? { modelLog: opts.modelLog } : {},
      ...opts.betaDropped ? { betaDropped: opts.betaDropped } : {}
    }, input)
  };
}
var TURN_IDLE_MS = 12e4;
var RESTRICTED_MAX_TOKENS = 1024;
var TURN_QUIET_ERROR = "the agent stopped responding (nothing for 2 minutes)";
async function containerGone(t, agentId, settleMs = CONTAINER_SETTLE_MS) {
  const down2 = async () => {
    try {
      return (await t.runtime.inspect(agentId)).state !== "running";
    } catch {
      return false;
    }
  };
  if (await down2()) return true;
  if (settleMs <= 0) return false;
  await new Promise((r) => setTimeout(r, settleMs));
  return down2();
}
var CONTAINER_SETTLE_MS = 750;
function runContainerTurn(t, input) {
  let resolveSession;
  let rejectSession;
  const session = new Promise((res, rej) => {
    resolveSession = res;
    rejectSession = rej;
  });
  session.catch(() => {
  });
  async function* events() {
    const abort = new AbortController();
    const onStop = () => abort.abort();
    if (input.signal?.aborted) abort.abort();
    else input.signal?.addEventListener("abort", onStop, { once: true });
    let unreachable = false;
    try {
      const info = await t.runtime.inspect(input.agentId);
      if (info.state !== "running") throw new ProviderTurnError("agent container is not running", "container_down", { cause: "not_running" });
      if (!info.hostPort) throw new ProviderTurnError("agent container has no published port", "container_down", { cause: "no_port" });
      const token = t.agentToken(input.agentId);
      if (!token) throw new Error("agent has no token");
      if (input.restricted === true) {
        const cap = await t.fetch(`http://127.0.0.1:${info.hostPort}/capabilities${t.agentRuntime !== void 0 ? `?runtime=${encodeURIComponent(t.agentRuntime)}` : ""}`, { headers: { Authorization: `Bearer ${token}` }, signal: abort.signal }).catch(() => void 0);
        const body = cap && cap.ok ? await cap.json().catch(() => void 0) : void 0;
        if (!body || body.restricted !== true) throw new Error(RESTRICTED_UNSUPPORTED);
      }
      const r = await t.fetch(`http://127.0.0.1:${info.hostPort}/turn`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        signal: abort.signal,
        body: JSON.stringify({ prompt: input.prompt, model: input.model, ...input.images && input.images.length > 0 ? { images: input.images } : {}, ...input.sessionRef ? { sessionId: input.sessionRef.value } : {}, ...input.system ? { system: input.system } : {}, web: input.web === true, browser: input.browser === true, serverDecides: true, ...t.providerId !== CLAUDE_PROVIDER_ID ? { limited: true } : {}, ...input.restricted === true ? { restricted: true } : {}, ...input.relaxed === true && input.restricted !== true ? { relaxed: true } : {}, ...input.skills && input.skills.length > 0 && input.restricted !== true ? { skills: [...input.skills] } : {}, ...input.connectorTools && input.connectorTools.length > 0 && input.restricted !== true && CONNECTOR_PROVIDERS.has(t.providerId) ? { connectorTools: input.connectorTools } : {}, ...t.agentRuntime !== void 0 ? { runtime: t.agentRuntime } : {} })
      }).catch((e) => {
        throw abort.signal.aborted ? e : new ProviderTurnError("the agent container did not answer", "container_down", { cause: "no_connect", port: info.hostPort ?? 0 });
      });
      if (!r.ok || !r.body) throw new ProviderTurnError(`agent service answered ${r.status}`, "container_down", { cause: "http", status: r.status });
      if (input.restricted === true && r.headers.get("x-orcie-restricted") !== "1") {
        abort.abort();
        throw new Error(RESTRICTED_UNSUPPORTED);
      }
      let sessionValue = input.sessionRef?.value;
      const base = `http://127.0.0.1:${info.hostPort}`;
      const answer = (id, body) => t.fetch(`${base}/toolresult`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ id, ...body }) }).catch(() => void 0);
      const modelCalls = /* @__PURE__ */ new Map();
      let lastUpstream = 0;
      let resumeAt;
      const runModel = (l) => {
        const id = String(l["id"]);
        if (modelCalls.has(id)) return;
        const ac = new AbortController();
        modelCalls.set(id, ac);
        const signal = AbortSignal.any([abort.signal, ac.signal]);
        void proxyModelCall({
          fetch: t.fetch,
          base,
          agentToken: token,
          agentId: input.agentId,
          hiredModel: input.model,
          limiter: t.limiter,
          // D46: web search exactly when the agent's web setting is on, read on each call (5165349; taint does not apply).
          webAllowed: () => input.webNow ? input.webNow() : input.web === true,
          credential: t.credential,
          rules: t.rules,
          ...t.modelAudit ? { audit: t.modelAudit } : {},
          ...t.betaDropped ? { betaDropped: t.betaDropped } : {},
          ...t.modelLog ? { log: t.modelLog } : {},
          ...input.restricted === true ? { maxTokens: RESTRICTED_MAX_TOKENS } : {},
          onUpstreamStatus: (status2, at) => {
            lastUpstream = status2;
            resumeAt = status2 === 429 ? at : void 0;
          },
          ...t.cooldown ? { cooldown: t.cooldown, cooldownKey: t.cooldownKey ?? "" } : {},
          ...t.upstreamFetch ? { upstreamFetch: t.upstreamFetch } : {},
          onUnreachable: () => {
            unreachable = true;
          }
        }, { id, provider: String(l["provider"]), method: String(l["method"]), path: String(l["path"]), headers: l["headers"], length: l["length"] }, signal).catch(() => void 0).finally(() => modelCalls.delete(id));
      };
      const auth = { Authorization: `Bearer ${token}` };
      const io = {
        async push(id, name2, bytes) {
          const r2 = await t.fetch(`${base}/files/in/${encodeURIComponent(id)}?name=${encodeURIComponent(name2)}`, { method: "PUT", headers: { ...auth, "Content-Type": "application/octet-stream" }, body: new Uint8Array(bytes), signal: abort.signal });
          const j = await r2.json().catch(() => ({}));
          if (r2.status !== 200 || typeof j.path !== "string") throw new Error(typeof j.error === "string" ? j.error.slice(0, 200) : "the file could not be saved in your storage");
          return j.path.slice(0, 400);
        },
        async pull(path, maxBytes) {
          const r2 = await t.fetch(`${base}/files/out?path=${encodeURIComponent(path)}&max=${maxBytes}`, { headers: auth, signal: abort.signal });
          if (r2.status !== 200 || !r2.body) {
            const j = await r2.json().catch(() => ({}));
            throw new Error(typeof j.error === "string" ? j.error.slice(0, 200) : "the file could not be read");
          }
          const raw = r2.headers.get("x-orcie-file-name") ?? "";
          let name2 = "file";
          try {
            name2 = decodeURIComponent(raw) || "file";
          } catch {
          }
          return { name: name2, body: Readable.fromWeb(r2.body) };
        }
      };
      const runCall = (id, name2, args) => {
        if (!input.onToolCall) {
          void answer(id, { ok: false, error: "tools are not available" });
          return;
        }
        input.onToolCall(name2, args, io).then((result) => answer(id, { ok: true, result }), (e) => answer(id, { ok: false, error: e instanceof Error ? e.message.slice(0, 300) : "tool failed" }));
      };
      const answerDecision = (id, tool, decInput) => {
        let d;
        try {
          d = input.decide ? input.decide(tool, decInput) : { allow: true };
        } catch {
          d = { allow: false, reason: "the platform could not decide" };
        }
        void t.fetch(`${base}/decideresult`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ id, allow: d.allow === true, ...d.reason ? { reason: d.reason.slice(0, 300) } : {} }) }).catch(() => void 0);
      };
      const answerCredential = (id, host, path) => {
        let c;
        try {
          c = input.codeHost?.(host, path);
        } catch {
          c = void 0;
        }
        const body = c && "password" in c ? { id, username: c.username, password: c.password } : c ? { id, refused: c.refused, ...c.entries?.length ? { entries: c.entries } : {} } : { id };
        void t.fetch(`${base}/credentialresult`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => void 0);
      };
      const decoder = new TextDecoder();
      let buf = "";
      const handle = function* (raw) {
        let l;
        try {
          l = JSON.parse(raw);
        } catch {
          return;
        }
        if (l.type === "ping") return;
        if (l.type === "session") {
          if (typeof l["id"] !== "string" || !SESSION_ID.test(l["id"])) throw new Error("agent service sent an invalid session id");
          sessionValue = l["id"];
        } else if (l.type === "text" && typeof l["text"] === "string") yield { type: "text", text: l["text"] };
        else if (l.type === "thinking" && typeof l["text"] === "string") yield { type: "thinking", text: l["text"] };
        else if (l.type === "tool" && typeof l["name"] === "string") {
          const host = safeHost(l["host"]);
          const id = typeof l["id"] === "string" && TOOL_USE_ID.test(l["id"]) ? l["id"] : void 0;
          const input2 = typeof l["input"] === "string" && l["input"] !== "" ? l["input"] : void 0;
          yield { type: "tool", name: l["name"], summary: typeof l["summary"] === "string" ? l["summary"] : "", ...host ? { host } : {}, ...id ? { id } : {}, ...input2 !== void 0 ? { input: input2 } : {} };
        } else if (l.type === "tool_end" && typeof l["id"] === "string" && TOOL_USE_ID.test(l["id"]) && typeof l["ok"] === "boolean") {
          const reason = l["reason"] === "refused" || l["reason"] === "error" ? l["reason"] : void 0;
          const output = typeof l["output"] === "string" && l["output"] !== "" ? l["output"] : void 0;
          const exitCode = typeof l["exitCode"] === "number" && Number.isSafeInteger(l["exitCode"]) && l["exitCode"] !== 0 ? l["exitCode"] : void 0;
          const signal = typeof l["signal"] === "string" && /^[A-Za-z0-9+_-]{1,32}$/.test(l["signal"]) ? l["signal"] : void 0;
          const errorSummary = typeof l["errorSummary"] === "string" && l["errorSummary"] !== "" && l["ok"] === false && signal === void 0 && exitCode === void 0 ? l["errorSummary"].slice(0, 200) : void 0;
          yield { type: "tool_end", id: l["id"], ok: l["ok"], ...!l["ok"] && reason ? { reason } : {}, ...output !== void 0 ? { output } : {}, ...signal !== void 0 ? { signal } : {}, ...signal === void 0 && exitCode !== void 0 ? { exitCode } : {}, ...errorSummary !== void 0 ? { errorSummary } : {} };
        } else if (l.type === "usage") {
          const n2 = (v) => Math.max(0, Math.round(Number(v) || 0));
          yield { type: "usage", inputTokens: n2(l["inputTokens"]), cacheWriteTokens: n2(l["cacheWriteTokens"]), cacheReadTokens: n2(l["cacheReadTokens"]), outputTokens: n2(l["outputTokens"]), ...l["estimated"] === true ? { estimated: true } : {} };
        } else if (l.type === "ran" && typeof l["model"] === "string" && MODEL_ID.test(l["model"])) yield { type: "ran", model: l["model"] };
        else if (l.type === "models" && Array.isArray(l["models"])) {
          const n2 = (v) => Math.max(0, Math.round(Number(v) || 0));
          const models = l["models"].slice(0, 8).flatMap((m) => {
            const o = m;
            return o && typeof o["model"] === "string" && MODEL_ID.test(o["model"]) ? [{ model: o["model"], inputTokens: n2(o["inputTokens"]), cacheWriteTokens: n2(o["cacheWriteTokens"]), cacheReadTokens: n2(o["cacheReadTokens"]), outputTokens: n2(o["outputTokens"]) }] : [];
          });
          if (models.length > 0) yield { type: "models", models };
        } else if (l.type === "model_request" && typeof l["id"] === "string" && typeof l["path"] === "string" && typeof l["method"] === "string") runModel(l);
        else if (l.type === "model_cancel" && typeof l["id"] === "string") modelCalls.get(l["id"])?.abort();
        else if (l.type === "decide" && typeof l["id"] === "string" && l["id"].length <= 64 && typeof l["tool"] === "string" && l["tool"].length <= 200) answerDecision(l["id"], l["tool"], l["input"]);
        else if (l.type === "credential" && typeof l["id"] === "string" && /^[a-f0-9]{24}$/.test(l["id"]) && typeof l["host"] === "string" && l["host"].length <= 253) answerCredential(l["id"], l["host"], typeof l["path"] === "string" && l["path"].length <= 1024 ? l["path"] : void 0);
        else if (l.type === "toolcall" && typeof l["id"] === "string" && l["id"].length <= 64 && typeof l["name"] === "string" && l["name"].length <= 64) runCall(l["id"], l["name"], l["args"]);
        else if (l.type === "error") {
          const msg = typeof l["message"] === "string" ? l["message"] : "turn failed";
          throw l["code"] === "model_not_found" || l["code"] === "stopped_vault" ? new ProviderTurnError(msg, l["code"]) : lastUpstream === 429 ? new ProviderTurnError(msg, "provider_limit", void 0, resumeAt) : new Error(msg);
        }
      };
      const idleMs = t.idleMs ?? TURN_IDLE_MS;
      const reader = r.body.getReader();
      let idle;
      const QUIET = /* @__PURE__ */ Symbol("quiet");
      let ended = false;
      try {
        for (; ; ) {
          const next = await Promise.race([reader.read(), new Promise((ok) => {
            idle = setTimeout(() => ok(QUIET), idleMs);
          })]);
          clearTimeout(idle);
          if (next === QUIET) throw new Error(TURN_QUIET_ERROR);
          if (next.done) {
            ended = true;
            break;
          }
          buf += decoder.decode(next.value, { stream: true });
          let nl;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const raw = buf.slice(0, nl);
            buf = buf.slice(nl + 1);
            if (Buffer.byteLength(raw) > MAX_LINE_BYTES) throw new Error("agent stream line too large");
            if (raw) yield* handle(raw);
          }
          if (Buffer.byteLength(buf) > MAX_LINE_BYTES) throw new Error("agent stream line too large");
        }
      } finally {
        clearTimeout(idle);
        if (!ended) void reader.cancel().catch(() => void 0);
        reader.releaseLock();
      }
      if (buf.trim()) yield* handle(buf);
      if (t.localLabel !== void 0 && unreachable) throw new ProviderTurnError(`Local model ${t.localLabel} can't be reached`, "local_unreachable");
      if (!sessionValue) throw new Error("turn ended without a session");
      resolveSession({ providerId: t.providerId, value: sessionValue });
    } catch (caught) {
      abort.abort();
      const e = t.localLabel !== void 0 && unreachable && !(caught instanceof ProviderTurnError) && !input.signal?.aborted ? new ProviderTurnError(`Local model ${t.localLabel} can't be reached`, "local_unreachable") : caught instanceof ProviderTurnError || input.signal?.aborted ? caught : await containerGone(t, input.agentId) ? new ProviderTurnError("the agent container stopped during the turn", "container_down") : caught;
      rejectSession(e);
      throw e;
    } finally {
      input.signal?.removeEventListener("abort", onStop);
      abort.abort();
      rejectSession(new Error("turn ended without a session"));
    }
  }
  return Object.assign(events(), { session });
}

// packages/server/src/adapters/deepseek-provider.ts
var cleanDeepSeekKey = (raw) => {
  const k = raw.replace(/[\s]+/g, "");
  return DEEPSEEK_KEY.test(k) ? k : void 0;
};

// packages/server/src/adapters/openrouter-models.ts
var OK_FOR_MS = 10 * 6e4;
var MAX_BYTES = 8 * 1024 * 1024;

// packages/server/src/adapters/openrouter-provider.ts
var cleanOpenRouterKey = (raw) => {
  const k = raw.replace(/[\s]+/g, "");
  return OPENROUTER_KEY.test(k) ? k : void 0;
};

// packages/server/src/cli/orcie.ts
import { execFileSync as execFileSync2, spawn as spawn3, spawnSync } from "node:child_process";
import { accessSync, closeSync as closeSync3, constants as fsConstants, existsSync as existsSync17, mkdirSync as mkdirSync14, openSync as openSync3, readFileSync as readFileSync16 } from "node:fs";
import { createServer as createServer2 } from "node:net";
import { dirname as dirname10, join as join24, resolve as resolve4 } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath as fileURLToPath2 } from "node:url";
import { Writable } from "node:stream";

// packages/server/src/adapters/docker-runtime.ts
import { realpathSync } from "node:fs";
import { execFile, spawn as nodeSpawn } from "node:child_process";
import { createHash as createHash3, createHmac, randomBytes as randomBytes4 } from "node:crypto";
import { chmodSync as chmodSync2, existsSync as existsSync2, statSync as statSync3, mkdirSync as mkdirSync2, mkdtempSync, readFileSync, rmSync as rmSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { tmpdir } from "node:os";
import { join as join2 } from "node:path";

// packages/server/src/adapters/sudo-policy.ts
var SUDO_LABEL = "com.automapal.orcie.sudo";
var SUDO_CAPS = ["CHOWN", "DAC_OVERRIDE", "FOWNER", "SETUID", "SETGID", "KILL"];

// packages/server/src/adapters/agent-disks.ts
import { closeSync, existsSync, ftruncateSync, mkdirSync, openSync, rmSync, statSync as statSync2, writeFileSync } from "node:fs";
import { join } from "node:path";
var DISK_MAX_GB = 2e3;
var DIR = /^\/[^:,\0\r\n]*$/;
var USER = /^\d{1,10}:\d{1,10}$/;
var LOOP = /^\/dev\/loop[0-9]{1,4}$/;
var IMAGE_ID = /^sha256:[a-f0-9]{64}$/;
var DiskTooSmall = class extends Error {
};
function createDisks(opts) {
  const { exec } = opts;
  const id = (agentId) => {
    if (!isValidId(agentId) || agentId.includes("..")) throw new Error("invalid agent id");
    if (opts.known && !opts.known(agentId)) throw new Error("unknown agent");
    return agentId;
  };
  const dirOk = (d) => {
    if (!DIR.test(d) || d.split("/").includes("..")) throw new Error("invalid disk folder");
    return d;
  };
  const fileName = (agentId, kind2) => `${id(agentId)}-${kind2}.disk`;
  const file = (agentId, kind2, dir) => join(dirOk(dir), fileName(agentId, kind2));
  const volume = (agentId, kind2) => `${opts.containerName(id(agentId))}-${kind2}-disk`;
  const fail = (r, what) => new Error(`${what} failed (${r.stderr.trim().split("\n").pop()?.slice(0, 200) ?? ""})`);
  const must = async (argv, what) => {
    const r = await exec(argv, void 0, 6e5);
    if (r.code !== 0) throw fail(r, what);
    return r;
  };
  const oneShot = (rest2, timeoutMs = 6e5) => runProbe((a) => exec(a, void 0, timeoutMs), rest2);
  const mustShot = async (rest2, what) => {
    const r = await oneShot(rest2);
    if (r.code !== 0) throw fail(r, what);
    return r;
  };
  const imageId = async (image) => {
    const r = await exec(["image", "inspect", "--format", "{{.Id}}", image]);
    const v = r.stdout.trim();
    if (r.code !== 0 || !IMAGE_ID.test(v)) throw new Error("the disk helper's image is not built here");
    return v;
  };
  const helper = (img, dir, argv) => oneShot([
    "--privileged",
    "--user",
    "0:0",
    "--network",
    "none",
    "--label",
    opts.label,
    "--mount",
    `type=bind,src=${dirOk(dir)},dst=/disks`,
    "--mount",
    "type=bind,src=/dev,dst=/dev",
    "--entrypoint",
    argv[0],
    "--",
    img,
    ...argv.slice(1)
  ]);
  const plain2 = (img, user, mounts, argv) => [
    "--network",
    "none",
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges",
    "--user",
    user,
    "--label",
    opts.label,
    ...mounts.flatMap((m) => ["--mount", m]),
    "--entrypoint",
    argv[0],
    "--",
    img,
    ...argv.slice(1)
  ];
  const loopOf = async (img, dir, name2) => {
    const r = await helper(img, dir, ["losetup", "-j", `/disks/${name2}`]);
    if (r.code !== 0) throw new Error("disk check failed (losetup -j)");
    const dev = r.stdout.trim().split("\n")[0]?.split(":")[0]?.trim();
    return dev && LOOP.test(dev) ? dev : void 0;
  };
  return {
    volume,
    file,
    async ensure(s) {
      id(s.agentId);
      dirOk(s.dir);
      if (!USER.test(s.user) || s.user.split(":").some((n2) => Number(n2) === 0)) throw new Error("invalid user");
      if (!Number.isInteger(s.gb) || s.gb < 1 || s.gb > DISK_MAX_GB) throw new Error("invalid disk size");
      const img = await imageId(s.image);
      mkdirSync(s.dir, { recursive: true, mode: 448 });
      const name2 = fileName(s.agentId, s.kind), path = join(s.dir, name2), bytes = s.gb * 1024 ** 3;
      const fresh = !existsSync(path);
      const pendingDir = `${s.dir}-pending`, pending = join(pendingDir, name2);
      if (fresh && s.migrateFrom && existsSync(s.migrateFrom)) {
        mkdirSync(pendingDir, { recursive: true, mode: 448 });
        writeFileSync(pending, "", { mode: 384 });
      }
      if (fresh) {
        const fd = openSync(path, "wx", 384);
        try {
          ftruncateSync(fd, bytes);
        } finally {
          closeSync(fd);
        }
        const [uid, gid] = s.user.split(":");
        const r = await oneShot(plain2(img, s.user, [`type=bind,src=${s.dir},dst=/disks`], ["mkfs.ext4", "-q", "-m", "0", "-E", `root_owner=${uid}:${gid}`, "-L", `orcie-${s.kind}`, "-F", `/disks/${name2}`]), 6e5);
        if (r.code !== 0) {
          rmSync(path, { force: true });
          throw new Error("formatting the disk failed");
        }
      }
      let dev = await loopOf(img, s.dir, name2);
      if (!dev) {
        const fsck = await helper(img, s.dir, ["e2fsck", "-p", `/disks/${name2}`]);
        if (fsck.code > 1) throw new Error("the agent's disk needs a manual check (e2fsck found problems it could not fix)");
        const a = await helper(img, s.dir, ["losetup", "-f", "--show", `/disks/${name2}`]);
        dev = a.stdout.trim();
        if (a.code !== 0 || !LOOP.test(dev)) throw new Error("attaching the agent's disk failed");
        opts.onEvent?.({ kind: "disk.attach", agentId: s.agentId });
      }
      if (!fresh && statSync2(path).size < bytes) {
        const t = await oneShot(plain2(img, s.user, [`type=bind,src=${s.dir},dst=/disks`], ["truncate", "-s", String(bytes), `/disks/${name2}`]), 12e4);
        if (t.code !== 0) throw new Error("growing the agent's disk failed: the file could not be resized");
        const c = await helper(img, s.dir, ["losetup", "-c", dev]);
        const using = await exec(["ps", "--quiet", "--filter", `volume=${volume(s.agentId, s.kind)}`, "--filter", "status=running"]);
        if (using.code !== 0) throw new Error("growing the agent's disk failed: the engine could not say whether it is in use");
        const mounted = using.stdout.trim() !== "";
        const f = c.code === 0 && !mounted ? await helper(img, s.dir, ["e2fsck", "-f", "-p", dev]) : c;
        if (f.code > 1) throw new Error("the agent's disk needs a manual check (e2fsck found problems it could not fix)");
        const g = c.code === 0 ? await helper(img, s.dir, ["resize2fs", dev]) : c;
        if (g.code !== 0) throw new Error(`growing the agent's disk failed: ${g.stderr.trim().split("\n").slice(-2).join(" ").slice(0, 300)}`);
        opts.onEvent?.({ kind: "disk.resize", agentId: s.agentId });
      }
      const vol = volume(s.agentId, s.kind);
      const vi = await exec(["volume", "inspect", "--format", `{{index .Options "device"}} {{index .Labels "${opts.label.split("=")[0]}"}}`, vol]);
      if (vi.code === 0) {
        const [device, owner] = vi.stdout.trim().split(" ");
        if (owner !== opts.label.split("=")[1]) throw new Error("container runtime refused: a volume with this name is not ours (D34)");
        if (device !== dev) await must(["volume", "rm", vol], "replacing the disk's volume");
      }
      if (vi.code !== 0 || vi.stdout.trim().split(" ")[0] !== dev) {
        await must(["volume", "create", "--driver", "local", "--label", opts.label, "--opt", "type=ext4", "--opt", "o=nosuid,nodev", "--opt", `device=${dev}`, vol], "creating the disk's volume");
      }
      if (existsSync(pending) && s.migrateFrom && existsSync(s.migrateFrom)) {
        dirOk(s.migrateFrom);
        const mounts = [`type=bind,src=${s.migrateFrom},dst=/from,readonly`, `type=volume,src=${vol},dst=/to`];
        await mustShot(plain2(img, s.user, mounts, ["cp", "-a", "--no-dereference", "/from/.", "/to/"]), "copying the agent's files onto its disk");
        const manifest = async (d) => (await mustShot(plain2(
          img,
          s.user,
          mounts,
          // files by size, everything else by type only (folder sizes differ between filesystems)
          ["find", d, "-mindepth", "1", "-path", `${d}/lost+found`, "-prune", "-o", "-type", "f", "-printf", "f %s %P\\n", "-o", "-printf", "%y %P\\n"]
        ), "checking the copy")).stdout.split("\n").filter(Boolean).sort().join("\n");
        if (await manifest("/from") !== await manifest("/to")) throw new Error("the copy onto the agent's disk did not match; the old folder is untouched");
        rmSync(pending, { force: true });
        opts.onEvent?.({ kind: "disk.migrate", agentId: s.agentId });
      }
      return vol;
    },
    async shrink(s) {
      id(s.agentId);
      dirOk(s.dir);
      if (!USER.test(s.user) || s.user.split(":").some((n2) => Number(n2) === 0)) throw new Error("invalid user");
      if (!Number.isInteger(s.gb) || s.gb < 1 || s.gb > DISK_MAX_GB) throw new Error("invalid disk size");
      const name2 = fileName(s.agentId, s.kind), path = join(s.dir, name2), bytes = s.gb * 1024 ** 3;
      if (!existsSync(path)) throw new Error("the agent has no disk yet");
      if (statSync2(path).size <= bytes) return;
      const img = await imageId(s.image);
      const using = await exec(["ps", "--quiet", "--filter", `volume=${volume(s.agentId, s.kind)}`, "--filter", "status=running"]);
      if (using.code !== 0 || using.stdout.trim() !== "") throw new Error("the agent's disk is in use; stop its container first");
      let dev = await loopOf(img, s.dir, name2);
      if (!dev) {
        const fsck = await helper(img, s.dir, ["e2fsck", "-p", `/disks/${name2}`]);
        if (fsck.code > 1) throw new Error("the agent's disk needs a manual check (e2fsck found problems it could not fix)");
        const a = await helper(img, s.dir, ["losetup", "-f", "--show", `/disks/${name2}`]);
        dev = a.stdout.trim();
        if (a.code !== 0 || !LOOP.test(dev)) throw new Error("attaching the agent's disk failed");
      }
      const f = await helper(img, s.dir, ["e2fsck", "-f", "-p", dev]);
      if (f.code > 1) throw new Error("the agent's disk needs a manual check (e2fsck found problems it could not fix)");
      const r = await helper(img, s.dir, ["resize2fs", dev, `${s.gb}G`]);
      if (r.code !== 0) {
        const why = r.stderr.trim().split("\n").slice(-2).join(" ").slice(0, 300);
        if (/smaller than minimum|No space left/i.test(r.stderr)) throw new DiskTooSmall(`the files on the disk don't fit in ${s.gb} GB`);
        throw new Error(`shrinking the agent's disk failed: ${why}`);
      }
      const d = await helper(img, s.dir, ["losetup", "-d", dev]);
      if (d.code !== 0) throw new Error("detaching the agent's disk failed");
      const t = await oneShot(plain2(img, s.user, [`type=bind,src=${s.dir},dst=/disks`], ["truncate", "-s", String(bytes), `/disks/${name2}`]), 12e4);
      if (t.code !== 0) throw new Error("shrinking the agent's disk failed: the file could not be resized");
      opts.onEvent?.({ kind: "disk.resize", agentId: s.agentId });
    },
    async release(agentId, kind2, dir, image) {
      id(agentId);
      const vol = volume(agentId, kind2);
      const vi = await exec(["volume", "inspect", "--format", `{{index .Labels "${opts.label.split("=")[0]}"}}`, vol]);
      if (vi.code === 0 && vi.stdout.trim() === opts.label.split("=")[1]) await exec(["volume", "rm", vol]);
      if (!existsSync(file(agentId, kind2, dir))) return;
      const img = await imageId(image);
      const dev = await loopOf(img, dir, fileName(agentId, kind2));
      if (dev) await helper(img, dir, ["losetup", "-d", dev]);
    },
    async archive(agentId, kind2, outDir, outName, user, image) {
      id(agentId);
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,200}\.tar\.gz$/.test(outName)) throw new Error("invalid archive name");
      dirOk(outDir);
      const img = await imageId(image);
      await mustShot(plain2(
        img,
        user,
        [`type=volume,src=${volume(agentId, kind2)},dst=/from,readonly`, `type=bind,src=${outDir},dst=/out`],
        ["tar", "-czf", `/out/${outName}`, "--exclude=./lost+found", "-C", "/from", "."]
      ), "packing the agent's disk");
    }
  };
}

// packages/server/src/adapters/docker-runtime.ts
var LOG_LIMIT = ["--log-driver", "json-file", "--log-opt", "max-size=10m", "--log-opt", "max-file=3"];
var cliSpawn = (argv) => nodeSpawn("docker", [...argv], { stdio: ["pipe", "pipe", "ignore"] });
var cliExec = (bin = "docker") => (argv, input, timeoutMs) => new Promise((resolve5) => {
  const child = execFile(bin, [...argv], { maxBuffer: 32 * 1024 * 1024, ...timeoutMs ? { timeout: timeoutMs } : {} }, (err, stdout, stderr) => {
    const code = err ? typeof err.code === "number" ? err.code : 1 : 0;
    resolve5({ code, stdout: String(stdout), stderr: String(stderr) });
  });
  if (input !== void 0) child.stdin?.end(input);
  else child.stdin?.end();
});
var IMAGE_REF = /^[a-z0-9][a-z0-9._\-/:@]{0,254}$/i;
var SIDECAR_STOP_S = 10;
var PIDS_LIMIT = 256;
var USER_SPEC = /^\d{1,10}:\d{1,10}$/;
var ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
var WORKSPACE_LABEL = "com.automapal.orcie.workspace";
var containerName = (workspaceId2, agentId) => `automapal-orcie-${workspaceId2}-${agentId}`.toLowerCase();
var BROWSER_LABEL = "com.automapal.orcie.browser";
var SKILLS_LABEL = "com.automapal.orcie.skills";
var SKILLS_MOUNT = "/opt/orcie-skills";
var CONNECTORS_LABEL = "com.automapal.orcie.connectors";
var CONNECTORS_PIDS_LIMIT = 256;
var SKILLS_HASH = /^[0-9a-f]{64}$/;
function agentSecurityFlags(sudo) {
  if (!sudo) return ["--cap-drop", "ALL", "--security-opt", "no-new-privileges", "--read-only"];
  return ["--cap-drop", "ALL", ...SUDO_CAPS.flatMap((c) => ["--cap-add", c])];
}
var DISK_LABEL = "com.automapal.orcie.disk";
var ENV_LABEL = "com.automapal.orcie.env-hmac";
function envLabel(key, imageId, env) {
  const h = createHmac("sha256", key).update(`image\0${imageId}\0`);
  for (const k of Object.keys(env).sort()) h.update(`${k}=${env[k]}\0`);
  return h.digest("hex");
}
var BROWSER_PIDS_LIMIT = 512;
var SIDECAR_POOL = { a: 10, b: 213 };
var SIDECAR_SUBNETS = 4096;
function sidecarSubnet(n2) {
  const i = (n2 % SIDECAR_SUBNETS + SIDECAR_SUBNETS) % SIDECAR_SUBNETS;
  const c = i >> 4, d = (i & 15) << 4;
  return { subnet: `${SIDECAR_POOL.a}.${SIDECAR_POOL.b}.${c}.${d}/28`, addr: `${SIDECAR_POOL.a}.${SIDECAR_POOL.b}.${c}.${d + 10}` };
}
function addrOfSubnet(subnet) {
  for (let n2 = 0; n2 < SIDECAR_SUBNETS; n2++) if (sidecarSubnet(n2).subnet === subnet) return sidecarSubnet(n2).addr;
  return void 0;
}
var EGRESS_ALIAS = "orcie-egress";
var BROWSER_APPARMOR = "orcie-browser";
var BROWSER_APPARMOR_CURRENT = `${BROWSER_APPARMOR} (enforce)`;
var WRONG_PROFILE_EXIT = 78;
var WrongProfileError = class extends Error {
  constructor(removal) {
    super(`wrong_profile: the browser sidecar is not running under the ${BROWSER_APPARMOR} AppArmor profile, so the browser stays off; load the profile (docs/design/agent-browser.md, D58)`);
    this.removal = removal;
  }
  removal;
  code = "wrong_profile";
};
function sidecarStatusOk(status2) {
  const field2 = (k) => new RegExp(`^${k}:\\s*(\\S+)\\s*$`, "m").exec(status2)?.[1];
  return field2("Seccomp") === "2" && field2("NoNewPrivs") === "1" && /^0+$/.test(field2("CapEff") ?? "x");
}
function sidecarInspectOk(j, net) {
  const h = j.HostConfig;
  if (!h || h.ReadonlyRootfs !== true || h.Privileged !== false || (h.CapAdd ?? []).length !== 0) return false;
  const opt = h.SecurityOpt ?? [];
  if (!opt.includes("no-new-privileges") || !opt.some((o) => o.startsWith("seccomp=")) || opt.some((o) => /^seccomp[=:]unconfined$/.test(o))) return false;
  const nets = Object.keys(j.NetworkSettings?.Networks ?? {});
  if (nets.length !== 1 || nets[0] !== net || h.NetworkMode !== void 0 && h.NetworkMode !== net) return false;
  const mounts = j.Mounts ?? [];
  if (mounts.length !== 2) return false;
  const sock = mounts.find((m) => m.Destination === "/sock"), prof = mounts.find((m) => m.Destination === "/browser");
  return sock?.Type === "volume" && (prof?.Type === "volume" || prof?.Type === "bind");
}
var BrowserStartFailedError = class extends Error {
  constructor(removal) {
    super("browser_start_failed: the browser sidecar stopped right after it started, so the browser stays off; see the container's log");
    this.removal = removal;
  }
  removal;
  code = "browser_start_failed";
};
var PROFILE_CACHE_MAX = 256;
var AGENT_READY_MS = 3e4;
var AGENT_READY_EVERY_MS = 250;
var SUDO_RO_DIRS = ["/app", "/etc/claude-code", "/etc/codex", "/opt/claude-code", "/opt/dsh", "/opt/gemini-cli", "/usr/local/bin", "/usr/local/share/orcie"];
var SUDO_GITCONFIG = "/usr/local/share/orcie/gitconfig";
function sudoUserScript(uid, gid) {
  if (!/^\d{1,10}$/.test(uid) || !/^\d{1,10}$/.test(gid)) throw new Error("bad uid or gid");
  return `u=$(getent passwd ${uid} | cut -d: -f1); if [ -z "$u" ]; then u=agent; echo "agent:x:${uid}:${gid}:agent:/data:/bin/bash" >> /etc/passwd; fi; grep -q "^$u:" /etc/shadow || echo "$u:*:20000:0:99999:7:::" >> /etc/shadow; rm -f /etc/ld.so.preload`;
}
var HOST_BLOCK_CHAIN = "ORCIE-HOSTBLOCK";
var HOST_BLOCK_LABEL = "com.automapal.orcie.hostblock";
var HOST_BLOCK_HELPER_LABEL = "com.automapal.orcie.hostblock-helper";
var hostBlockHelperName = (workspaceId2, agentId) => `${containerName(workspaceId2, agentId)}.hostblock`;
var HOST_BLOCK_DIR = "/run/orcie-hostblock";
var HostBlockError = class extends Error {
  code = "host_block_failed";
  constructor() {
    super("host_block_failed: Orcie couldn't block this agent from the host (Docker Desktop), so the agent doesn't start; see orcie doctor");
  }
};
var HostReachableError = class extends Error {
  code = "host_reachable";
  constructor() {
    super("host_reachable: this agent can still reach Orcie on this computer (Docker Desktop) after the host block, so the agent doesn't start; see orcie doctor");
  }
};
var HOST_REACHABLE_EXIT = 3;
var COLIMA_HOST_ADDRESSES = ["192.168.5.2", "192.168.106.1"];
var hostExtra = (list) => {
  const ok = [...new Set(list)].filter((a) => /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/.test(a) && !/^(?:0|127|2[2-5]\d)\./.test(a));
  return ok.slice(0, 8).join(",");
};
var hostProbePorts = (ports) => {
  const ok = [...new Set(ports)].filter((p) => Number.isInteger(p) && p > 0 && p < 65536).slice(0, 8);
  return ok.join(",");
};
function isDockerDesktop(os, operatingSystem) {
  if (os === "win32") return true;
  return os === "darwin" && /^Docker Desktop$/.test((operatingSystem ?? "").trim());
}
var DOCKER_DESKTOP_VM_RANGE = "192.168.65.0/24";
var HOST_BLOCK_SCRIPT = String.raw`
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const dns = require("node:dns").promises;
const net = require("node:net");
const run = (t, a) => execFileSync(t, a, { stdio: ["ignore", "pipe", "pipe"] }).toString();
const hex4 = (h) => [3, 2, 1, 0].map((i) => parseInt(h.slice(i * 2, i * 2 + 2), 16)).join(".");
const hex6 = (h) => h.match(/.{4}/g).join(":");
(async () => {
  const ns = fs.readlinkSync("/proc/self/ns/net");
  fs.rmSync("/out/ready", { force: true });
  const stamp = process.env.ORCIE_HOSTBLOCK_STAMP || "";
  if (!/^net:\[\d+\] [0-9a-f-]{36} \d{1,20}$/.test(stamp) || stamp.split(" ")[0] !== ns) throw new Error("bad stamp");
  const v4 = new Set(["${DOCKER_DESKTOP_VM_RANGE}"]), v6 = new Set();
  for (const h of ["host.docker.internal", "gateway.docker.internal", "host.lima.internal"]) {
    try { for (const a of await dns.lookup(h, { all: true })) (a.family === 4 ? v4 : v6).add(a.family === 4 ? a.address + "/32" : a.address + "/128"); } catch {}
  }
  for (const l of fs.readFileSync("/proc/net/route", "utf8").split("\n").slice(1)) {
    const f = l.trim().split(/\s+/); if (f[1] === "00000000" && f[2] && f[2] !== "00000000") v4.add(hex4(f[2]) + "/32");
  }
  try {
    for (const l of fs.readFileSync("/proc/net/ipv6_route", "utf8").split("\n")) {
      const f = l.trim().split(/\s+/); if (f[0] === "0".repeat(32) && f[1] === "00" && f[4] && !/^0+$/.test(f[4])) v6.add(hex6(f[4]) + "/128");
    }
  } catch {}
  // Colima: its fixed host addresses, and the ones this start's VM reported (validated here again as plain IPv4).
  for (const a of ${JSON.stringify(COLIMA_HOST_ADDRESSES)}.concat((process.env.ORCIE_HOSTBLOCK_EXTRA || "").split(",").filter(Boolean).slice(0, 8))) if (/^\d{1,3}(\.\d{1,3}){3}$/.test(a) && a.split(".").every((o) => Number(o) < 256)) v4.add(a + "/32");
  const dnsServers = fs.readFileSync("/etc/resolv.conf", "utf8").split("\n").map((l) => /^nameserver\s+(\S+)/.exec(l)?.[1]).filter(Boolean);
  let hasV6 = false;
  try { hasV6 = fs.readFileSync("/proc/net/if_inet6", "utf8").split("\n").some((l) => l.trim() && !/\slo$/.test(l.trim())); } catch {}
  // QA on 965202d7: the chain's rules are swapped in one step (iptables-restore --noflush: declaring the chain empties it and
  // the new rules go in within the same commit), so a running agent never sees an empty chain between two turns. The jump
  // from OUTPUT is only ever added before an old one is removed, so there is always one.
  const apply = (t, dsts, nsv) => {
    const lines = ["*filter", ":${HOST_BLOCK_CHAIN} - [0:0]"];
    // Mac run on edf55ef2 (shared Colima): the server reaches the agent through the published port, from the VM's bridge address,
    // and that address is dropped below. Replies of a connection that came in (ESTABLISHED, RELATED) go out first; anything the
    // agent starts toward the host is NEW, so it is still dropped.
    lines.push("-A ${HOST_BLOCK_CHAIN} -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN");
    for (const d of nsv) for (const p of ["udp", "tcp"]) lines.push("-A ${HOST_BLOCK_CHAIN} -d " + d + " -p " + p + " --dport 53 -j RETURN");
    for (const d of dsts) lines.push("-A ${HOST_BLOCK_CHAIN} -d " + d + " -j DROP");
    lines.push("COMMIT", "");
    execFileSync(t + "-restore", ["--noflush"], { input: lines.join("\n"), stdio: ["pipe", "pipe", "pipe"] });
    const jump = (l) => l === "-A OUTPUT -j ${HOST_BLOCK_CHAIN}";
    const out = () => run(t, ["-S", "OUTPUT"]).split("\n").filter((l) => l.startsWith("-A OUTPUT"));
    if (!out().length || !jump(out()[0])) run(t, ["-I", "OUTPUT", "1", "-j", "${HOST_BLOCK_CHAIN}"]);
    // Extra jumps after the first (from an earlier run) go, last first; the first stays throughout.
    for (let k = out().length - 1; k > 0; k--) if (jump(out()[k])) run(t, ["-D", "OUTPUT", String(k + 1)]);
    const n = run(t, ["-S", "${HOST_BLOCK_CHAIN}"]).split("\n").filter((l) => / -j DROP$/.test(l)).length;
    if (n !== dsts.size || !jump(out()[0])) throw new Error(t + ": " + n + " of " + dsts.size + " rules");
  };
  apply("iptables", v4, dnsServers.filter((d) => !d.includes(":")));
  // IPv6 too (host.docker.internal can resolve to an IPv6 address): required whenever the container has an IPv6 address.
  if (hasV6 || v6.size) apply("ip6tables", v6, dnsServers.filter((d) => d.includes(":")));
  // D121 head 3, QA: check from here (the helper, in the agent's namespace, under the rules just applied), not with anything of
  // the agent's. Each blocked address, plus the host gateway, on each of Orcie's ports: a connection, or a refusal from the far
  // end, means the host answered, so the stamp is not written and the agent never starts. A drop fails at once (EPERM) or times out.
  const ports = process.env.ORCIE_HOSTBLOCK_PORTS || "";
  if (!/^\d{1,5}(,\d{1,5}){0,7}$/.test(ports)) throw new Error("bad ports");
  const targets = new Set(["192.168.65.254"]);
  for (const d of [...v4, ...v6]) if (!d.endsWith("/24")) targets.add(d.replace(/\/\d+$/, ""));
  const reached = [];
  await Promise.all([...targets].flatMap((h) => ports.split(",").map((p) => new Promise((done) => {
    const c = net.connect({ host: h, port: Number(p), timeout: 1500 });
    const end = (hit) => { if (hit) reached.push(h + ":" + p); c.destroy(); done(); };
    c.on("connect", () => end(true));
    c.on("timeout", () => end(false));
    c.on("error", (e) => end(e && (e.code === "ECONNREFUSED" || e.code === "ECONNRESET")));
  }))));
  if (reached.length) { console.error("host reachable: " + reached.sort().join(" ")); process.exit(${HOST_REACHABLE_EXIT}); }
  fs.writeFileSync("/out/ready", stamp + "\n");
  console.log("blocked " + v4.size + " " + v6.size + ", probed " + targets.size + " addresses");
})().catch((e) => { console.error(String(e && e.message || e)); process.exit(1); });
`;
function createDockerRuntime(opts) {
  const platform2 = opts.platform ?? hostPlatform;
  const appArmor = opts.browserAppArmor ?? true;
  if (!isValidId(opts.workspaceId)) throw new Error("invalid workspace id");
  const envKey = opts.envKey ?? randomBytes4(32);
  if (envKey.length < 32) throw new Error("env label key too short");
  const exec = opts.exec ?? cliExec();
  const nameOf = (agentId) => {
    if (!isValidId(agentId)) throw new Error("invalid agent id");
    return containerName(opts.workspaceId, agentId);
  };
  const label = `${WORKSPACE_LABEL}=${opts.workspaceId}`;
  const disks = createDisks({ exec, workspaceId: opts.workspaceId, containerName: nameOf, label, ...opts.onDisk ? { onEvent: opts.onDisk } : {}, ...opts.agentKnown ? { known: opts.agentKnown } : {} });
  const restartFor = (disk, block) => ["--restart", disk || block ? "no" : "unless-stopped"];
  const diskWant = (d) => d ? String(d.gb) : "none";
  const waits = /* @__PURE__ */ new Map();
  const endWait = (agentId) => {
    waits.get(agentId)?.abort();
    waits.delete(agentId);
  };
  const stopping = /* @__PURE__ */ new Map();
  const stopFor = async (agentId, fn) => {
    stopping.set(agentId, (stopping.get(agentId) ?? 0) + 1);
    endWait(agentId);
    try {
      return await serial(`a:${agentId}`, fn);
    } finally {
      const n2 = (stopping.get(agentId) ?? 1) - 1;
      if (n2 > 0) stopping.set(agentId, n2);
      else stopping.delete(agentId);
    }
  };
  async function waitReady(agentId, port, runId) {
    const w = opts.waitReady;
    const f = w.fetch ?? fetch;
    const ctrl = new AbortController();
    endWait(agentId);
    if (stopping.has(agentId)) ctrl.abort();
    waits.set(agentId, ctrl);
    const until = Date.now() + (w.timeoutMs ?? AGENT_READY_MS);
    try {
      for (; ; ) {
        if (ctrl.signal.aborted) throw new Error("the agent was removed while its container was starting");
        try {
          const res = await f(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(2e3)]) });
          if (res.status === 200) {
            const j = await res.json().catch(() => void 0);
            if (j?.run === runId) return;
          }
        } catch {
        }
        if (ctrl.signal.aborted) throw new Error("the agent was removed while its container was starting");
        if (Date.now() >= until) throw new Error(`the agent didn't come up: its service did not answer within ${Math.round((w.timeoutMs ?? AGENT_READY_MS) / 1e3)} s`);
        await new Promise((r) => {
          const t = setTimeout(r, w.everyMs ?? AGENT_READY_EVERY_MS);
          ctrl.signal.addEventListener("abort", () => {
            clearTimeout(t);
            r();
          }, { once: true });
        });
      }
    } finally {
      if (waits.get(agentId) === ctrl) waits.delete(agentId);
    }
  }
  const egressName = `automapal-orcie-${opts.workspaceId}-browser-egress`.toLowerCase();
  const chains = /* @__PURE__ */ new Map();
  function serial(key, fn) {
    const run2 = (chains.get(key) ?? Promise.resolve()).catch(() => void 0).then(fn);
    const tail = run2.catch(() => void 0);
    chains.set(key, tail);
    void tail.then(() => {
      if (chains.get(key) === tail) chains.delete(key);
    });
    return run2;
  }
  const must = async (argv) => {
    const r = await exec(argv);
    if (r.code !== 0) throw new Error(`container runtime failed: ${argv[0]} (${r.stderr.trim().split("\n")[0] ?? ""})`);
    return r;
  };
  const num = (n2, what) => {
    if (!Number.isFinite(n2) || n2 <= 0) throw new Error(`invalid ${what}`);
    return String(n2);
  };
  async function lookup(agentId, suffix = "") {
    const r = await exec(["container", "inspect", "--format", "{{json .}}", nameOf(agentId) + suffix]);
    if (r.code !== 0) return { kind: "absent" };
    let j;
    try {
      j = JSON.parse(r.stdout);
    } catch {
      return { kind: "foreign" };
    }
    return j.Config?.Labels?.[WORKSPACE_LABEL] === opts.workspaceId ? { kind: "ours", j } : { kind: "foreign" };
  }
  async function owned(agentId) {
    const l = await lookup(agentId);
    if (l.kind === "absent") throw new Error("container runtime failed: no such agent container");
    if (l.kind === "foreign") throw new Error("container runtime refused: a container with this name is not ours (D34)");
    return nameOf(agentId);
  }
  async function inspect(agentId) {
    const l = await lookup(agentId);
    if (l.kind !== "ours") return { state: "missing" };
    const j = l.j;
    const bind = Object.values(j.NetworkSettings?.Ports ?? {}).flat().find((b) => b?.HostPort);
    const running = j.State?.Running === true;
    return {
      state: running ? "running" : "stopped",
      ...j.Config?.Image ? { image: j.Config.Image } : {},
      ...j.Image ? { imageId: j.Image } : {},
      ...running && bind?.HostPort ? { hostPort: Number(bind.HostPort) } : {}
    };
  }
  const profileOk = /* @__PURE__ */ new Map();
  const runKey = (j) => j.Id && j.State?.StartedAt ? `${j.Id} ${j.State.StartedAt}` : void 0;
  const forget = (id) => {
    if (id) {
      for (const [k, v] of profileOk) if (v === id) profileOk.delete(k);
    }
  };
  async function ensureHostBlockVolume(agentId, fresh = false) {
    const vol = `${nameOf(agentId)}-hostblock`;
    const r = await exec(["volume", "inspect", "--format", `{{index .Labels "${WORKSPACE_LABEL}"}}`, vol]);
    if (r.code === 0) {
      if (r.stdout.trim() !== opts.workspaceId) throw new Error("container runtime refused: a volume with this name is not ours (D34)");
      if (!fresh) return vol;
      await clearHostBlockHelpers(agentId, vol, "volume-rm");
      if ((await exec(["volume", "rm", vol])).code !== 0) {
        await clearHostBlockHelpers(agentId, vol, "volume-rm");
        await must(["volume", "rm", vol]);
      }
    }
    await must(["volume", "create", "--label", label, vol]);
    return vol;
  }
  async function clearHostBlockHelpers(agentId, vol, before = "run") {
    const r = await exec(["ps", "--all", "--filter", `label=${label}`, "--format", "{{.ID}}"]);
    if (r.code !== 0) return;
    for (const id of r.stdout.split("\n").map((x) => x.trim()).filter((x) => /^[a-f0-9]{12,64}$/.test(x))) {
      const i = await exec(["container", "inspect", "--format", `{{index .Config.Labels "${WORKSPACE_LABEL}"}}|{{index .Config.Labels "${HOST_BLOCK_HELPER_LABEL}"}}|{{range .Mounts}}{{.Name}}={{.Destination}}	{{end}}|{{.State.Status}}`, id]);
      if (i.code !== 0) continue;
      const [ws, helper, mounts = "", state = ""] = i.stdout.trim().split("|");
      if (ws !== opts.workspaceId) continue;
      const held = mounts.split("	");
      const ended = ["created", "exited", "dead"].includes(state.trim());
      const orphan = before === "volume-rm" && ended && held.some((m) => m.startsWith(`${vol}=`));
      const oldHelper = held.includes(`${vol}=/out`) && ended;
      const staleAgent = held.includes(`${vol}=${HOST_BLOCK_DIR}`) && ended;
      if (helper === agentId || oldHelper || staleAgent || orphan) await exec(["rm", "--force", id]);
    }
  }
  async function hostBlockOrphans() {
    const r = await exec(["ps", "--all", "--filter", `label=${label}`, "--format", "{{.ID}}"]);
    if (r.code !== 0) return [];
    const out = [];
    for (const id of r.stdout.split("\n").map((x) => x.trim()).filter((x) => /^[a-f0-9]{12,64}$/.test(x))) {
      const i = await exec(["container", "inspect", "--format", `{{index .Config.Labels "${WORKSPACE_LABEL}"}}|{{.Name}}|{{.Config.Image}}|{{range .Mounts}}{{.Name}}={{.Destination}}	{{end}}|{{.State.Status}}`, id]);
      if (i.code !== 0) continue;
      const [ws, rawName = "", image = "", mounts = "", state = ""] = i.stdout.trim().split("|");
      if (ws !== opts.workspaceId) continue;
      const running = !["created", "exited", "dead"].includes(state.trim());
      const name2 = rawName.replace(/^\//, "");
      const vol = mounts.split("	").map((m) => m.split("=")[0] ?? "").find((v) => v.endsWith("-hostblock"));
      if (!vol) continue;
      const agent = vol.slice(0, -"-hostblock".length);
      if (name2 === agent || running && name2 === `${agent}.hostblock`) continue;
      out.push(running ? { name: name2, image, volume: vol, running: true } : { name: name2, image, volume: vol });
    }
    return out;
  }
  const roVolumes = /* @__PURE__ */ new Map();
  const roStarting = /* @__PURE__ */ new Map();
  let roLock = Promise.resolve();
  const roLocked = (f) => {
    const r = roLock.then(f, f);
    roLock = r.catch(() => void 0);
    return r;
  };
  async function withRoVolumes(image, f) {
    const idr = await must(["image", "inspect", "--format", "{{.Id}}", image]);
    const id = idr.stdout.trim().replace(/^sha256:/, "").slice(0, 12);
    if (!/^[a-f0-9]{3,12}$/.test(id)) throw new Error("container runtime refused: unexpected image id");
    roStarting.set(id, (roStarting.get(id) ?? 0) + 1);
    try {
      const vols = await ensureRoVolumes(id, image);
      try {
        await sweepRoVolumes(id);
      } catch {
      }
      return await f(vols);
    } finally {
      const n2 = (roStarting.get(id) ?? 1) - 1;
      if (n2 > 0) roStarting.set(id, n2);
      else roStarting.delete(id);
    }
  }
  async function sweepRoVolumes(current) {
    const ls = await exec(["volume", "ls", "--filter", `label=${label}`, "--format", "{{.Name}}"]);
    if (ls.code !== 0) return;
    for (const v of ls.stdout.split("\n").map((x) => x.trim())) {
      const m = /^orcie-ro-([a-f0-9]{3,12})-\d+$/.exec(v);
      if (!m || m[1] === current) continue;
      const id = m[1];
      await roLocked(async () => {
        if (roStarting.has(id)) return;
        const r = await exec(["volume", "inspect", "--format", `{{index .Labels "${WORKSPACE_LABEL}"}}`, v]);
        if (r.code !== 0 || r.stdout.trim() !== opts.workspaceId) return;
        roVolumes.delete(id);
        await exec(["volume", "rm", v]);
      });
    }
  }
  async function ensureRoVolumes(id, image) {
    let p = roVolumes.get(id);
    if (!p) {
      p = roLocked(async () => {
        const vols = SUDO_RO_DIRS.map((d, i) => [`orcie-ro-${id}-${i}`, d]);
        for (const [v] of vols) {
          const r = await exec(["volume", "inspect", "--format", `{{index .Labels "${WORKSPACE_LABEL}"}}`, v]);
          if (r.code === 0) {
            if (r.stdout.trim() !== opts.workspaceId) throw new Error("container runtime refused: a volume with this name is not ours (D34)");
            continue;
          }
          await must(["volume", "create", "--label", label, v]);
        }
        const script = vols.map(([, d], i) => `if [ -d ${d} ]; then if [ ! -e /ro/${i}/.orcie-ro ]; then cp -a ${d}/. /ro/${i}/ && touch /ro/${i}/.orcie-ro; fi; echo ${i}; fi`).join("; ");
        const run2 = await runProbe(exec, [
          "--network",
          "none",
          "--user",
          "0",
          "--cap-drop",
          "ALL",
          "--cap-add",
          "DAC_OVERRIDE",
          "--cap-add",
          "CHOWN",
          "--cap-add",
          "FOWNER",
          "--entrypoint",
          "sh",
          ...vols.flatMap(([v], i) => ["--mount", `type=volume,src=${v},dst=/ro/${i}`]),
          "--",
          image,
          "-c",
          script
        ]);
        if (run2.code !== 0) throw new Error(`container runtime failed: run (${run2.stderr.trim().split("\n")[0] ?? ""})`);
        const present = new Set(run2.stdout.split("\n").map((x) => x.trim()).filter((x) => /^\d+$/.test(x)).map(Number));
        return vols.filter((_, i) => present.has(i));
      });
      roVolumes.set(id, p);
      p.catch(() => roVolumes.delete(id));
    }
    return p;
  }
  async function runStampOf(id) {
    const r = await exec(["exec", id, "sh", "-c", "readlink /proc/1/ns/net; cat /proc/sys/kernel/random/boot_id; cat /proc/1/stat"], void 0, 1e4);
    if (r.code !== 0) return void 0;
    const [ns = "", boot = "", ...rest2] = r.stdout.split("\n");
    const stat = rest2.join("\n");
    const start = stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19];
    if (!/^net:\[\d+\]$/.test(ns.trim()) || !/^[0-9a-f-]{36}$/.test(boot.trim()) || !start || !/^\d{1,20}$/.test(start)) return void 0;
    return `${ns.trim()} ${boot.trim()} ${start}`;
  }
  async function hostBlockNow(agentId) {
    const hb = opts.hostBlock;
    const extra = hostExtra(await (hb.extra?.() ?? Promise.resolve([])).catch(() => []));
    const l = await lookup(agentId);
    if (l.kind !== "ours" || !l.j.Id) throw new HostBlockError();
    const id = l.j.Id;
    const stamp = await runStampOf(id);
    if (!stamp) throw new HostBlockError();
    const vol = await ensureHostBlockVolume(agentId);
    await clearHostBlockHelpers(agentId, vol);
    const r = await exec([
      "run",
      "--rm",
      "--name",
      hostBlockHelperName(opts.workspaceId, agentId),
      "--label",
      label,
      "--label",
      `${HOST_BLOCK_HELPER_LABEL}=${agentId}`,
      "--network",
      `container:${id}`,
      "--user",
      "0",
      "--cap-drop",
      "ALL",
      "--cap-add",
      "NET_ADMIN",
      "--cap-add",
      "NET_RAW",
      "--security-opt",
      "no-new-privileges",
      "--read-only",
      // The stamp is the helper's only input, checked by its pattern here and again in the script.
      "--env",
      `ORCIE_HOSTBLOCK_STAMP=${stamp}`,
      "--env",
      `ORCIE_HOSTBLOCK_PORTS=${hostProbePorts(hb.ports)}`,
      "--env",
      `ORCIE_HOSTBLOCK_EXTRA=${extra}`,
      "--mount",
      `type=volume,src=${vol},dst=/out`,
      "--entrypoint",
      "node",
      "--",
      hb.image,
      "-e",
      HOST_BLOCK_SCRIPT
    ], void 0, 6e4);
    if (r.code !== 0) await clearHostBlockHelpers(agentId, vol);
    if (r.code === HOST_REACHABLE_EXIT) {
      console.error(`host block: an agent can still reach the host: ${r.stderr.trim().slice(0, 300)}`);
      throw new HostReachableError();
    }
    if (r.code !== 0) {
      console.error(`host block failed for an agent: ${r.stderr.trim().slice(0, 300)}`);
      throw new HostBlockError();
    }
    const again = await exec(["exec", id, "cat", `${HOST_BLOCK_DIR}/ready`], void 0, 1e4);
    if (again.code !== 0 || again.stdout.trim() !== stamp || await runStampOf(id) !== stamp) throw new HostBlockError();
  }
  async function sidecarConfined(j, agentId) {
    const key = runKey(j);
    if (!key || !j.Id) return false;
    if (profileOk.has(key)) return true;
    if (!sidecarInspectOk(j, `${nameOf(agentId)}-browser-net`)) return false;
    const st = await exec(["exec", j.Id, "cat", "/proc/1/status"], void 0, 1e4);
    if (st.code !== 0 || !sidecarStatusOk(st.stdout)) return false;
    let ok = true;
    if (appArmor) {
      const r = await exec(["exec", j.Id, "cat", "/proc/1/attr/current"], void 0, 1e4);
      ok = r.code === 0 && r.stdout.replace(/\0?\n?$/, "") === BROWSER_APPARMOR_CURRENT;
    }
    if (ok) {
      forget(j.Id);
      profileOk.set(key, j.Id);
      while (profileOk.size > PROFILE_CACHE_MAX) profileOk.delete(profileOk.keys().next().value);
    }
    return ok;
  }
  async function removeSidecar(target, id) {
    forget(id);
    if ((await exec(["rm", "--force", target])).code === 0) return "removed";
    await exec(["update", "--restart=no", target]);
    const killed = (await exec(["kill", target])).code === 0;
    console.error(`browser sidecar could not be removed and was ${killed ? "killed" : "not killed either"}; it is kept from restarting (D58(d))`);
    return killed ? "killed" : "kill_failed";
  }
  async function ensureSocketVolume(agentId) {
    const vol = `${nameOf(agentId)}-browser-sock`;
    const r = await exec(["volume", "inspect", "--format", `{{index .Labels "${WORKSPACE_LABEL}"}}`, vol]);
    if (r.code === 0 && r.stdout.trim() !== opts.workspaceId) throw new Error("container runtime refused: a volume with this name is not ours (D34)");
    if (r.code !== 0) await must(["volume", "create", "--label", label, vol]);
  }
  function ensureBrowser(spec, user, cpus2) {
    return serial(`b:${spec.agentId}`, async () => {
      try {
        await ensureBrowserNow(spec, user, cpus2);
      } catch (e) {
        if (!(e instanceof WrongProfileError) || e.removal !== "removed") throw e;
        await new Promise((r) => setTimeout(r, opts.browserRetryMs ?? 2e3));
        await ensureBrowserNow(spec, user, cpus2);
      }
    });
  }
  async function ensureBrowserNow(spec, user, cpus2) {
    const b = spec.browser;
    if (!IMAGE_REF.test(b.image)) throw new Error("invalid browser image reference");
    if (!hostPathOk(b.storageDir, platform2)) throw new Error("invalid browser storage folder");
    if (!hostPathOk(b.seccompProfile, platform2)) throw new Error("invalid seccomp profile path");
    const base = nameOf(spec.agentId), sc = `${base}-browser`, net = `${base}-browser-net`, vol = `${base}-browser-sock`;
    const l = await lookup(spec.agentId, "-browser");
    if (l.kind === "foreign") throw new Error("container runtime refused: a container with this name is not ours (D34)");
    const want = await exec(["image", "inspect", "--format", "{{.Id}}", b.image]);
    if (want.code !== 0) throw new Error("browser image not found; run setup again to build it");
    const sameDisk = (l.kind === "ours" ? l.j.Config?.Labels?.[DISK_LABEL] ?? "none" : "") === diskWant(b.disk);
    const fixed = await sidecarAddr(net);
    const atFixed = l.kind === "ours" && fixed !== void 0 && l.j.NetworkSettings?.Networks?.[net]?.IPAddress === fixed;
    if (l.kind === "ours" && l.j.State?.Running === true && l.j.Image === want.stdout.trim() && sameDisk && await sidecarConfined(l.j, spec.agentId) && atFixed) {
      if (l.j.HostConfig?.RestartPolicy?.Name !== "no") await must(["update", "--restart=no", l.j.Id ?? sc]);
      return;
    }
    if (l.kind === "ours") {
      forget(l.j.Id);
      await must(["rm", "--force", sc]);
    }
    const ni = await exec(["network", "inspect", "--format", `{{.Internal}} {{index .Labels "${WORKSPACE_LABEL}"}}`, net]);
    const good = ni.code === 0 && ni.stdout.trim() === `true ${opts.workspaceId}` && fixed !== void 0;
    if (ni.code === 0 && !good) {
      if (!ni.stdout.trim().endsWith(` ${opts.workspaceId}`)) throw new Error("container runtime refused: a network with this name is not ours (D34)");
      await serial("egress", () => exec(["network", "disconnect", "--force", net, egressName]));
      await must(["network", "rm", net]);
    }
    if (!good) await createSidecarNet(net);
    const addr = await sidecarAddr(net);
    if (!addr) throw new Error("the browser's network has no fixed address for it");
    await ensureEgress(b.image, user, net);
    if ((await exec(["volume", "inspect", vol])).code !== 0) await must(["volume", "create", "--label", label, vol]);
    const profileMount = b.disk ? `type=volume,src=${await disks.ensure({ agentId: spec.agentId, kind: "browser", dir: b.disk.dir, gb: b.disk.gb, user, image: b.image, migrateFrom: b.storageDir })},dst=/browser` : `type=bind,src=${b.storageDir},dst=/browser`;
    await must([
      "run",
      "--detach",
      "--init",
      ...LOG_LIMIT,
      "--name",
      sc,
      "--label",
      label,
      "--label",
      `${BROWSER_LABEL}=sidecar`,
      "--label",
      `${DISK_LABEL}=${diskWant(b.disk)}`,
      "--network",
      net,
      "--ip",
      addr,
      "--env",
      `ORCIE_EGRESS=${EGRESS_ALIAS}:3128`,
      "--env",
      `ORCIE_DOWNLOAD_MAX_MB=${Number.isInteger(b.downloadMaxMb) && b.downloadMaxMb >= 1 ? b.downloadMaxMb : 100}`,
      "--user",
      user,
      "--cap-drop",
      "ALL",
      "--security-opt",
      "no-new-privileges",
      "--security-opt",
      `seccomp=${b.seccompProfile}`,
      // Without AppArmor (Windows) the entrypoint is told so, and checks its own seccomp, no-new-privileges and capabilities instead.
      ...appArmor ? ["--security-opt", `apparmor=${BROWSER_APPARMOR}`] : ["--env", "ORCIE_BROWSER_APPARMOR=0"],
      "--cpus",
      cpus2,
      "--memory",
      "2048m",
      "--memory-swap",
      "2048m",
      "--pids-limit",
      String(BROWSER_PIDS_LIMIT),
      "--read-only",
      "--tmpfs",
      "/tmp:rw,nosuid,nodev,size=512m",
      "--shm-size",
      "1g",
      "--mount",
      `type=volume,src=${vol},dst=/sock`,
      "--mount",
      profileMount,
      // Never restarted by the engine on its own (owner's report, 2026-12-07): after a VM restart dockerd can start a sidecar
      // before AppArmor is up, unconfined, which the next check then refuses. Only ensure starts it, and checks it.
      "--restart",
      "no",
      "--",
      b.image
    ]);
    const gone = async (j) => {
      const removal = j ? await removeSidecar(j.Id ?? sc, j.Id) : "removed";
      throw j?.State?.ExitCode === WRONG_PROFILE_EXIT ? new WrongProfileError(removal) : new BrowserStartFailedError(removal);
    };
    const up2 = (j) => j.State?.Running === true && j.State?.Restarting !== true;
    const started = await lookup(spec.agentId, "-browser");
    if (started.kind !== "ours" || !up2(started.j)) return gone(started.kind === "ours" ? started.j : void 0);
    if (!await sidecarConfined(started.j, spec.agentId)) {
      const again = await lookup(spec.agentId, "-browser");
      if (again.kind !== "ours" || !up2(again.j) || again.j.Id !== started.j.Id) return gone(again.kind === "ours" ? again.j : void 0);
      throw new WrongProfileError(await removeSidecar(started.j.Id ?? sc, started.j.Id));
    }
  }
  async function sidecarAddr(net) {
    const r = await exec(["network", "inspect", "--format", "{{range .IPAM.Config}}{{.Subnet}} {{end}}", net]);
    if (r.code !== 0) return void 0;
    for (const s of r.stdout.trim().split(/\s+/)) {
      const a = addrOfSubnet(s);
      if (a) return a;
    }
    return void 0;
  }
  async function createSidecarNet(net, what = "browser") {
    const start = createHash3("sha256").update(net).digest().readUInt16BE(0);
    let last = "";
    for (let k = 0; k < 64; k++) {
      const { subnet } = sidecarSubnet(start + k);
      const r = await exec(["network", "create", "--internal", "--subnet", subnet, "--label", label, net]);
      if (r.code === 0) return;
      last = r.stderr;
      if (!/overlap/i.test(r.stderr)) break;
    }
    throw new Error(`the ${what}'s network could not be made${last ? `: ${last.trim().slice(0, 200)}` : ""}`);
  }
  async function egressHoldNow(agentId, hosts) {
    const addr = await sidecarAddr(`${nameOf(agentId)}-browser-net`);
    if (!addr) return false;
    const l = await lookupName(egressName);
    if (l.kind !== "ours" || l.j.State?.Running !== true) return false;
    const cmd2 = hosts ? { cmd: "hold", addr, hosts } : { cmd: "unhold", addr };
    const r = await exec(["exec", "-i", l.j.Id, "node", "/app/src/ctl.mjs", "egress"], `${JSON.stringify(cmd2)}
`, 1e4);
    try {
      const j = JSON.parse(r.stdout.trim().split("\n").at(-1) ?? "");
      return j.held === (hosts !== null);
    } catch {
      return false;
    }
  }
  function ensureEgress(image, user, net) {
    return serial("egress", () => ensureEgressNow(image, user, net));
  }
  async function ensureEgressNow(image, user, net) {
    const l = await lookupName(egressName);
    if (l.kind === "foreign") throw new Error("container runtime refused: a container with this name is not ours (D34)");
    const want = (await exec(["image", "inspect", "--format", "{{.Id}}", image])).stdout.trim();
    if (!(l.kind === "ours" && l.j.State?.Running === true && l.j.Image === want)) {
      if (l.kind === "ours") await must(["rm", "--force", egressName]);
      await must([
        "run",
        "--detach",
        "--init",
        ...LOG_LIMIT,
        "--name",
        egressName,
        "--label",
        label,
        "--label",
        `${BROWSER_LABEL}=egress`,
        "--user",
        user,
        "--cap-drop",
        "ALL",
        "--security-opt",
        "no-new-privileges",
        "--read-only",
        "--tmpfs",
        "/tmp:rw,nosuid,nodev,size=16m",
        "--cpus",
        "1",
        "--memory",
        "256m",
        "--memory-swap",
        "256m",
        "--pids-limit",
        "64",
        "--restart",
        "unless-stopped",
        "--",
        image,
        "node",
        "/app/src/egress.mjs"
      ]);
    }
    const nets = await exec(["container", "inspect", "--format", "{{json .NetworkSettings.Networks}}", egressName]);
    let joined = {};
    try {
      joined = JSON.parse(nets.stdout);
    } catch {
    }
    if (!(net in joined)) await must(["network", "connect", "--alias", EGRESS_ALIAS, net, egressName]);
  }
  async function lookupName(name2) {
    const r = await exec(["container", "inspect", "--format", "{{json .}}", name2]);
    if (r.code !== 0) return { kind: "absent" };
    let j;
    try {
      j = JSON.parse(r.stdout);
    } catch {
      return { kind: "foreign" };
    }
    return j.Config?.Labels?.[WORKSPACE_LABEL] === opts.workspaceId ? { kind: "ours", j } : { kind: "foreign" };
  }
  function removeSidecarOnly(agentId) {
    return serial(`b:${agentId}`, () => removeSidecarOnlyNow(agentId));
  }
  async function removeSidecarOnlyNow(agentId) {
    const l = await lookup(agentId, "-browser");
    if (l.kind === "ours") {
      const target = l.j.Id ?? `${nameOf(agentId)}-browser`;
      await stopGracefully(target);
      await removeSidecar(target, l.j.Id);
    }
  }
  async function stopGracefully(target) {
    await exec(["stop", "--time", String(SIDECAR_STOP_S), target], void 0, (SIDECAR_STOP_S + 10) * 1e3);
  }
  function removeBrowserAll(agentId) {
    return serial(`b:${agentId}`, () => removeBrowserAllNow(agentId));
  }
  async function removeBrowserAllNow(agentId) {
    const base = nameOf(agentId);
    const l = await lookup(agentId, "-browser");
    if (l.kind === "ours") {
      forget(l.j.Id);
      await stopGracefully(`${base}-browser`);
      await exec(["rm", "--force", `${base}-browser`]);
    }
    await serial("egress", async () => {
      if ((await lookupName(egressName)).kind === "ours") await exec(["network", "disconnect", "--force", `${base}-browser-net`, egressName]);
    });
    for (const [kind2, n2] of [["network", `${base}-browser-net`], ["volume", `${base}-browser-sock`]]) {
      const r = await exec([kind2, "inspect", "--format", `{{index .Labels "${WORKSPACE_LABEL}"}}`, n2]);
      if (r.code === 0 && r.stdout.trim() === opts.workspaceId) await exec([kind2, "rm", n2]);
    }
  }
  async function ensureConnectorsNow(spec, user) {
    if (!IMAGE_REF.test(spec.image) || !IMAGE_REF.test(spec.egressImage)) throw new Error("invalid plugins image reference");
    const base = nameOf(spec.agentId), sc = `${base}-connectors`, net = `${base}-connectors-net`, vol = `${base}-connectors-cache`;
    const l = await lookup(spec.agentId, "-connectors");
    if (l.kind === "foreign") throw new Error("container runtime refused: a container with this name is not ours (D34)");
    const want = await exec(["image", "inspect", "--format", "{{.Id}}", spec.image]);
    if (want.code !== 0) throw new Error("plugins image not found; run setup again to build it");
    const wantId = want.stdout.trim();
    const hmac = envLabel(envKey, wantId, spec.fingerprint);
    const fixed = await sidecarAddr(net);
    const atFixed = l.kind === "ours" && fixed !== void 0 && l.j.NetworkSettings?.Networks?.[net]?.IPAddress === fixed;
    const sameLabels = l.kind === "ours" && l.j.Config?.Labels?.[ENV_LABEL] === hmac && l.j.Config?.Labels?.[CONNECTORS_LABEL] === "sidecar";
    if (l.kind === "ours" && l.j.State?.Running === true && l.j.Image === wantId && sameLabels && atFixed) {
      await ensureEgress(spec.egressImage, user, net);
      await connectorsUnhold(fixed);
      return;
    }
    if (l.kind === "ours") {
      forget(l.j.Id);
      await must(["rm", "--force", sc]);
    }
    const ni = await exec(["network", "inspect", "--format", `{{.Internal}} {{index .Labels "${WORKSPACE_LABEL}"}}`, net]);
    const good = ni.code === 0 && ni.stdout.trim() === `true ${opts.workspaceId}` && fixed !== void 0;
    if (ni.code === 0 && !good) {
      if (!ni.stdout.trim().endsWith(` ${opts.workspaceId}`)) throw new Error("container runtime refused: a network with this name is not ours (D34)");
      await serial("egress", () => exec(["network", "disconnect", "--force", net, egressName]));
      await must(["network", "rm", net]);
    }
    if (!good) await createSidecarNet(net, "plugin sidecar");
    const addr = await sidecarAddr(net);
    if (!addr) throw new Error("the plugin sidecar's network has no fixed address for it");
    await ensureEgress(spec.egressImage, user, net);
    if ((await exec(["volume", "inspect", vol])).code !== 0) await must(["volume", "create", "--label", label, vol]);
    await must([
      "run",
      "--detach",
      "--init",
      ...LOG_LIMIT,
      "--name",
      sc,
      "--label",
      label,
      "--label",
      `${CONNECTORS_LABEL}=sidecar`,
      "--label",
      `${ENV_LABEL}=${hmac}`,
      "--network",
      net,
      "--ip",
      addr,
      "--user",
      user,
      "--cap-drop",
      "ALL",
      "--security-opt",
      "no-new-privileges",
      "--cpus",
      "1",
      "--memory",
      "1024m",
      "--memory-swap",
      "1024m",
      "--pids-limit",
      String(CONNECTORS_PIDS_LIMIT),
      "--read-only",
      "--tmpfs",
      "/tmp:rw,nosuid,nodev,size=256m",
      "--mount",
      `type=volume,src=${vol},dst=/cache`,
      "--restart",
      "no",
      "--",
      spec.image
    ]);
    const started = await lookup(spec.agentId, "-connectors");
    if (started.kind !== "ours" || started.j.State?.Running !== true) {
      if (started.kind === "ours") {
        forget(started.j.Id);
        await exec(["rm", "--force", started.j.Id ?? sc]);
      }
      throw new Error("the plugin sidecar stopped right after it started; see its log");
    }
    await connectorsUnhold(addr);
  }
  async function connectorsUnhold(addr) {
    const e = await lookupName(egressName);
    if (e.kind !== "ours" || e.j.State?.Running !== true) throw new Error("the egress proxy isn't running");
    const r = await exec(["exec", "-i", e.j.Id, "node", "/app/src/ctl.mjs", "egress"], `${JSON.stringify({ cmd: "unhold", addr })}
`, 1e4);
    let ok = false;
    try {
      ok = JSON.parse(r.stdout.trim().split("\n").at(-1) ?? "").held === false;
    } catch {
    }
    if (!ok) throw new Error("the egress proxy didn't take the plugin sidecar's address");
  }
  async function removeConnectorsNow(agentId) {
    const base = nameOf(agentId);
    const l = await lookup(agentId, "-connectors");
    if (l.kind === "ours") {
      forget(l.j.Id);
      await exec(["rm", "--force", l.j.Id ?? `${base}-connectors`]);
    }
    await serial("egress", async () => {
      if ((await lookupName(egressName)).kind === "ours") await exec(["network", "disconnect", "--force", `${base}-connectors-net`, egressName]);
    });
    for (const [kind2, n2] of [["network", `${base}-connectors-net`], ["volume", `${base}-connectors-cache`]]) {
      const r = await exec([kind2, "inspect", "--format", `{{index .Labels "${WORKSPACE_LABEL}"}}`, n2]);
      if (r.code === 0 && r.stdout.trim() === opts.workspaceId) await exec([kind2, "rm", n2]);
    }
  }
  return {
    inspect,
    startConnectors(spec) {
      const user = spec.user ?? "1000:1000";
      if (!USER_SPEC.test(user)) return Promise.reject(new Error("invalid container user"));
      return serial(`c:${spec.agentId}`, () => ensureConnectorsNow(spec, user));
    },
    removeConnectors(agentId) {
      return serial(`c:${agentId}`, () => removeConnectorsNow(agentId));
    },
    async connectorPipe(agentId) {
      const l = await lookup(agentId, "-connectors");
      if (l.kind !== "ours" || l.j.State?.Running !== true || l.j.Config?.Labels?.[CONNECTORS_LABEL] !== "sidecar") return void 0;
      const p = (opts.spawn ?? cliSpawn)(["exec", "-i", l.j.Id, "node", "/app/ctl.mjs"]);
      let ended = false;
      const ends = [];
      const end = () => {
        if (ended) return;
        ended = true;
        for (const f of ends) f();
      };
      p.on("exit", end);
      p.stdout.on("end", end);
      p.stdin.on("error", end);
      return {
        write: (d) => {
          if (!ended) p.stdin.write(d);
        },
        onData: (fn) => {
          p.stdout.on("data", (d) => fn(d));
        },
        onEnd: (fn) => {
          ends.push(fn);
        },
        close: () => {
          try {
            p.stdin.end();
            p.kill();
          } catch {
          }
          end();
        }
      };
    },
    async listCreated() {
      const r = await exec(["ps", "--all", "--format", "{{.Names}}	{{.Image}}	{{.State}}"]);
      if (r.code !== 0) return [];
      return r.stdout.split("\n").map((l) => l.trim().split("	")).filter((p) => p.length === 3 && p[0] && p[1] && p[2] === "created").map(([name2, image]) => ({ name: name2, image }));
    },
    hostBlockOrphans,
    async removeLegacy(oldNamespace, dataDir2) {
      const removed = [];
      const left = [];
      if (!isValidId(oldNamespace) || oldNamespace === opts.workspaceId) return { removed, left };
      const slash = (p) => dockerMountKey(p, platform2.os).replace(/\/?$/, "/");
      const roots = [.../* @__PURE__ */ new Set([slash(dataDir2), (() => {
        try {
          return slash(realpathSync(dataDir2));
        } catch {
          return slash(dataDir2);
        }
      })()])];
      const r = await exec(["ps", "--all", "--filter", `label=${WORKSPACE_LABEL}=${oldNamespace}`, "--format", "{{.ID}}"]);
      if (r.code !== 0) return { removed, left };
      for (const id of r.stdout.split("\n").map((x) => x.trim()).filter((x) => /^[a-f0-9]{12,64}$/.test(x))) {
        const i = await exec(["container", "inspect", "--format", `{{index .Config.Labels "${WORKSPACE_LABEL}"}}|{{.Name}}|{{range .Mounts}}{{.Type}}={{if eq .Type "volume"}}{{.Name}}{{else}}{{.Source}}{{end}}	{{end}}`, id]);
        if (i.code !== 0) {
          left.push({ name: id, reason: "could not be inspected" });
          continue;
        }
        const [lab, rawName = "", mounts = ""] = i.stdout.trim().split("|");
        const name2 = rawName.replace(/^\//, "");
        const sources = mounts.split("	").filter(Boolean);
        if (lab !== oldNamespace) continue;
        const inside2 = (m) => {
          const [type, ...rest2] = m.split("=");
          const v = rest2.join("=");
          if (type === "volume") return v.startsWith(`automapal-orcie-${oldNamespace.toLowerCase()}-`);
          return type === "bind" && roots.some((root2) => slash(v).startsWith(root2));
        };
        if (!sources.some((m) => m.startsWith("bind="))) continue;
        const outside = sources.filter((m) => !inside2(m));
        if (outside.length === sources.length) continue;
        if (!name2.startsWith(`automapal-orcie-${oldNamespace.toLowerCase()}-`)) {
          left.push({ name: name2, reason: "not named as an Orcie container" });
          continue;
        }
        if (outside.length) {
          left.push({ name: name2, reason: "mounts this data folder and something outside it" });
          continue;
        }
        if ((await exec(["rm", "--force", id])).code === 0) removed.push(name2);
        else left.push({ name: name2, reason: "docker rm failed" });
      }
      return { removed, left };
    },
    async imageLabel(image, key) {
      if (!/^[A-Za-z0-9][A-Za-z0-9._\/:@-]{0,254}$/.test(image) || !/^[a-z0-9.-]{1,100}$/.test(key)) throw new Error("invalid image or label");
      const r = await exec(["image", "inspect", "--format", `{{ index .Config.Labels "${key}" }}`, image]);
      const v = r.code === 0 ? r.stdout.trim() : "";
      return v && v !== "<no value>" ? v : void 0;
    },
    ensure(spec) {
      return serial(`a:${spec.agentId}`, async () => {
        const name2 = nameOf(spec.agentId);
        for (const k of Object.keys(spec.env)) if (!ENV_NAME.test(k)) throw new Error("invalid environment name");
        for (const v of Object.values(spec.env)) if (/[\r\n\0]/.test(v)) throw new Error("invalid environment value");
        if (!IMAGE_REF.test(spec.image)) throw new Error("invalid image reference");
        if (!hostPathOk(spec.storageDir, platform2)) throw new Error("invalid storage folder");
        if (spec.skills && (!SKILLS_HASH.test(spec.skills.hash) || !hostPathOk(spec.skills.dir, platform2))) throw new Error("invalid skills snapshot");
        const user = spec.user ?? "1000:1000";
        if (!USER_SPEC.test(user)) throw new Error("invalid user");
        if (user.split(":").some((n2) => Number(n2) === 0)) throw new Error("containers must not run as root (uid or gid 0)");
        const cpus2 = num(spec.cpus, "cpus"), mem = num(spec.memoryMb, "memory");
        const port = Number(num(spec.servicePort, "port"));
        const l = await lookup(spec.agentId);
        if (l.kind === "foreign") throw new Error("container runtime refused: a container with this name is not ours (D34)");
        const hadBrowser = l.kind === "ours" && l.j.Config?.Labels?.[BROWSER_LABEL] === "1";
        const current = await inspect(spec.agentId);
        const want = await exec(["image", "inspect", "--format", "{{.Id}}", spec.image]);
        if (want.code !== 0) throw new Error("agent image not found; build it first");
        const wantId = want.stdout.trim();
        const browserOff = void 0;
        if (spec.browser !== void 0) await ensureSocketVolume(spec.agentId);
        const withBrowser = spec.browser !== void 0;
        const envHmac = envLabel(envKey, wantId, spec.env);
        const sameEnv = l.kind === "ours" && l.j.Config?.Labels?.[ENV_LABEL] === envHmac;
        const sameDisk = l.kind === "ours" && (l.j.Config?.Labels?.[DISK_LABEL] ?? "none") === diskWant(spec.disk);
        const sudoWant = spec.sudo === true ? "1" : "0";
        const sameSudo = l.kind === "ours" && (l.j.Config?.Labels?.[SUDO_LABEL] ?? "0") === sudoWant;
        const block = !!opts.hostBlock && !await (opts.hostBlock.skip?.() ?? Promise.resolve(false)).catch(() => false);
        const restartNo = block || platform2.os === "darwin";
        const blockWant = block ? "1" : restartNo ? "2" : "0";
        const sameBlock = l.kind === "ours" && (l.j.Config?.Labels?.[HOST_BLOCK_LABEL] ?? "0") === blockWant;
        const skillsWant = spec.skills?.hash ?? "none";
        const sameSkills = l.kind === "ours" && (l.j.Config?.Labels?.[SKILLS_LABEL] ?? "none") === skillsWant;
        if (current.state === "running" && current.imageId === wantId && hadBrowser === withBrowser && sameEnv && sameDisk && sameSudo && sameBlock && sameSkills) {
          if (block) await hostBlockNow(spec.agentId);
          return browserOff ? { ...current, browserOff } : current;
        }
        if (current.state !== "missing") await must(["rm", "--force", name2]);
        const dataMount = spec.disk ? `type=volume,src=${await disks.ensure({ agentId: spec.agentId, kind: "data", dir: spec.disk.dir, gb: spec.disk.gb, user, image: spec.image, migrateFrom: spec.storageDir })},dst=/data` : `type=bind,src=${spec.storageDir},dst=/data`;
        const runId = randomBytes4(16).toString("hex");
        const dir = mkdtempSync(join2(tmpdir(), "orcie-env-"));
        const envFile = join2(dir, "env");
        try {
          writeFileSync2(envFile, Object.entries({ ...spec.env, ORCIE_RUN_ID: runId }).map(([k, v]) => `${k}=${v}
`).join(""), { mode: 384 });
          chmodSync2(envFile, 384);
          const hostBlockMount = block ? ["--env", "ORCIE_HOST_BLOCK=1", "--mount", `type=volume,src=${await ensureHostBlockVolume(spec.agentId, true)},dst=${HOST_BLOCK_DIR},readonly`] : [];
          const run2 = (ro) => must([
            // --init (D39 rule 3): the agent service is the main process under Docker's init; if it dies the container ends, and the
            // service's end-of-turn sweep only runs under that init.
            "run",
            "--detach",
            "--init",
            ...LOG_LIMIT,
            "--name",
            name2,
            "--label",
            label,
            "--label",
            `${ENV_LABEL}=${envHmac}`,
            "--label",
            `${DISK_LABEL}=${diskWant(spec.disk)}`,
            "--label",
            `${SUDO_LABEL}=${sudoWant}`,
            "--env-file",
            envFile,
            "--user",
            user,
            ...agentSecurityFlags(spec.sudo === true),
            "--cpus",
            cpus2,
            "--memory",
            `${mem}m`,
            "--memory-swap",
            `${mem}m`,
            "--pids-limit",
            String(PIDS_LIMIT),
            // The root filesystem is read-only (D71: writable with sudo); scratch space is a size-limited tmpfs, and /data (the agent's
            // storage) is the only other writable place.
            "--tmpfs",
            "/tmp:rw,nosuid,nodev,size=256m",
            "--publish",
            `127.0.0.1::${port}`,
            "--mount",
            dataMount,
            // The browser sidecar's MCP socket, and nothing else of the browser's (never its profile or downloads).
            ...withBrowser ? ["--label", `${BROWSER_LABEL}=1`, "--mount", `type=volume,src=${nameOf(spec.agentId)}-browser-sock,dst=/browser-sock`] : [],
            // D121: the host block's marker, read-only here; the service waits for it (ORCIE_HOST_BLOCK=1).
            "--label",
            `${HOST_BLOCK_LABEL}=${blockWant}`,
            // #642: the owner's picked skills, a snapshot only Orcie writes; read-only, and root in a sudo container can't remount it
            // (no SYS_ADMIN, D152).
            "--label",
            `${SKILLS_LABEL}=${skillsWant}`,
            ...spec.skills ? ["--mount", `type=bind,src=${spec.skills.dir},dst=${SKILLS_MOUNT},readonly`] : [],
            ...hostBlockMount,
            // D152: a sudo container's Orcie files are read-only (root can't remount: no SYS_ADMIN), and git reads its system config from there.
            ...ro ? [...ro.flatMap(([v, d]) => ["--mount", `type=volume,src=${v},dst=${d},readonly`]), "--env", `GIT_CONFIG_SYSTEM=${SUDO_GITCONFIG}`] : [],
            ...restartFor(spec.disk, restartNo),
            "--",
            spec.image
          ]);
          await (spec.sudo === true ? withRoVolumes(spec.image, run2) : run2(void 0));
        } finally {
          rmSync2(dir, { recursive: true, force: true });
        }
        if (spec.sudo === true) {
          const m = /^(\d{1,10}):(\d{1,10})$/.exec(user);
          if (m) await must(["exec", "-u", "0", name2, "sh", "-c", sudoUserScript(m[1], m[2])]);
        }
        if (hadBrowser && !withBrowser) await removeBrowserAll(spec.agentId);
        if (block) await hostBlockNow(spec.agentId);
        let info = await inspect(spec.agentId);
        if (opts.waitReady) {
          if (info.state !== "running" || info.hostPort === void 0) throw new Error("the agent didn't come up: its container is not running");
          await waitReady(spec.agentId, info.hostPort, runId);
          info = await inspect(spec.agentId);
        }
        return browserOff ? { ...info, browserOff } : info;
      });
    },
    async stop(agentId) {
      return stopFor(agentId, async () => {
        await removeSidecarOnly(agentId);
        await must(["stop", await owned(agentId)]);
      });
    },
    async stopAll() {
      const r = await exec(["ps", "--filter", `label=${label}`, "--format", "{{.ID}}"]);
      if (r.code !== 0) throw new ContainersLeftRunning(0, void 0);
      const ids = [...new Set(r.stdout.split("\n").map((x) => x.trim()).filter((x) => /^[a-f0-9]{12,64}$/.test(x)))];
      const gone = (x) => /no such container/i.test(x.stderr);
      const done = await Promise.all(ids.map(async (id) => {
        const l = await exec(["container", "inspect", "--format", `{{index .Config.Labels "${WORKSPACE_LABEL}"}}`, id]);
        if (l.code !== 0) return gone(l) ? "gone" : "left";
        if (l.stdout.trim() !== opts.workspaceId) return "foreign";
        const st = await exec(["stop", id]);
        return st.code === 0 ? "stopped" : gone(st) ? "gone" : "left";
      }));
      const stopped = done.filter((x) => x === "stopped").length, left = done.filter((x) => x === "left").length;
      if (left > 0) throw new ContainersLeftRunning(stopped, left);
      return stopped;
    },
    async removeWorkspace(o) {
      const out = { containers: 0, networks: 0, volumes: 0 };
      const left = [];
      const ids = async (kind2) => {
        const args = kind2 === "ps" ? ["ps", "--all", "--filter", `label=${label}`, "--format", "{{.ID}}"] : [kind2, "ls", "--filter", `label=${label}`, "--format", kind2 === "volume" ? "{{.Name}}" : "{{.ID}}"];
        const r = await exec(args);
        if (r.code !== 0 && kind2 === "ps") throw new Error("docker didn't answer");
        if (r.code !== 0) {
          left.push(`the ${kind2}s (Docker didn't list them)`);
          return [];
        }
        return r.stdout.split("\n").map((x) => x.trim()).filter((x) => /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(x));
      };
      const gone = (x) => /no such/i.test(x.stderr ?? "");
      const labelOf = async (kind2, id) => {
        const r = await exec([kind2, "inspect", "--format", `{{index ${kind2 === "container" ? ".Config.Labels" : ".Labels"} "${WORKSPACE_LABEL}"}}`, id]);
        return r.code === 0 ? r.stdout.trim() : gone(r) ? null : void 0;
      };
      const sweep = async (kind2, list, rm) => {
        let removed = 0;
        let kept = 0;
        for (const id of await ids(list)) {
          const l = await labelOf(kind2, id);
          if (l === null) continue;
          if (l !== void 0 && l !== opts.workspaceId) continue;
          if (l === void 0) {
            kept++;
            continue;
          }
          const r = await exec(rm(id));
          if (r.code === 0) removed++;
          else if (!gone(r)) kept++;
        }
        if (kept) left.push(`${kept} ${kind2}${kept === 1 ? "" : "s"}`);
        return removed;
      };
      out.containers = await sweep("container", "ps", (id) => ["rm", "--force", id]);
      out.networks = await sweep("network", "network", (id) => ["network", "rm", id]);
      if (o?.volumes !== false) out.volumes = await sweep("volume", "volume", (id) => ["volume", "rm", id]);
      if (left.length) out.left = left;
      return out;
    },
    async remove(agentId) {
      return stopFor(agentId, async () => {
        const l = await lookup(agentId);
        if (l.kind === "foreign") throw new Error("container runtime refused: a container with this name is not ours (D34)");
        if (l.kind === "ours") await exec(["rm", "--force", nameOf(agentId)]);
        await removeBrowserAll(agentId);
      });
    },
    async stopBrowser(agentId) {
      await removeSidecarOnly(agentId);
    },
    async resizeDisk(agentId, dir, gb, user, image) {
      const f = disks.file(agentId, "data", dir);
      if (!existsSync2(f)) return;
      const spec = { agentId, kind: "data", dir, gb, user, image };
      if (statSync3(f).size < gb * 1024 ** 3) await disks.ensure(spec);
      else await disks.shrink(spec);
    },
    async releaseDisks(agentId, dir, images) {
      await disks.release(agentId, "data", dir, images.data);
      if (images.browser) await disks.release(agentId, "browser", dir, images.browser);
    },
    async archiveDisk(agentId, dir, outDir, name2, user, image) {
      if (!existsSync2(disks.file(agentId, "data", dir))) return false;
      await disks.archive(agentId, "data", outDir, name2, user, image);
      return true;
    },
    async startBrowser(b) {
      const user = b.user ?? "1000:1000";
      if (!USER_SPEC.test(user)) throw new Error("invalid user");
      if (user.split(":").some((n2) => Number(n2) === 0)) throw new Error("containers must not run as root (uid or gid 0)");
      await ensureSocketVolume(b.agentId);
      await ensureBrowser({ agentId: b.agentId, browser: { image: b.image, storageDir: b.storageDir, seccompProfile: b.seccompProfile, ...b.downloadMaxMb ? { downloadMaxMb: b.downloadMaxMb } : {}, ...b.disk ? { disk: b.disk } : {} } }, user, num(b.cpus, "cpus"));
    },
    async removeBrowser(agentId) {
      await removeSidecarOnly(agentId);
    },
    async inspectBrowser(agentId) {
      const l = await lookup(agentId, "-browser");
      if (l.kind !== "ours") return { state: "missing" };
      if (l.j.State?.Running === true && l.j.State?.Restarting !== true) return { state: "running" };
      return { state: "exited", ...typeof l.j.State?.ExitCode === "number" ? { exitCode: l.j.State.ExitCode } : {} };
    },
    async freeMemoryMb() {
      const info = await exec(["info", "--format", "{{.MemTotal}}"]);
      const total = info.code === 0 && /^[0-9]{1,16}$/.test(info.stdout.trim()) ? Number(info.stdout.trim()) : void 0;
      if (!total) return void 0;
      const ps = await exec(["ps", "--filter", `label=${label}`, "--format", `{{.ID}} {{.Label "${BROWSER_LABEL}"}}`]);
      if (ps.code !== 0) return void 0;
      const agents = ps.stdout.split("\n").map((x) => x.trim().split(" ")).filter(([id, b]) => /^[a-f0-9]{12,64}$/.test(id ?? "") && b !== "sidecar" && b !== "egress").map(([id]) => id);
      let used = 0;
      if (agents.length) {
        const st = await exec(["stats", "--no-stream", "--format", "{{.ID}} {{.MemUsage}}", ...agents]);
        const real2 = st.code === 0 ? memUsages(st.stdout) : void 0;
        if (real2 && real2.length === agents.length) used = real2.reduce((a, b) => a + b + AGENT_HEADROOM_MB * 1024 * 1024, 0);
        else {
          const m = await exec(["container", "inspect", "--format", "{{.HostConfig.Memory}}", ...agents]);
          if (m.code !== 0) return void 0;
          for (const v of m.stdout.split("\n").map((x) => x.trim()).filter(Boolean)) used += /^[0-9]{1,16}$/.test(v) ? Number(v) : 0;
        }
      }
      return Math.max(0, Math.floor((total - used) / (1024 * 1024)));
    },
    async browserLive(agentId) {
      const l = await lookup(agentId, "-browser");
      if (l.kind !== "ours" || l.j.State?.Running !== true) return void 0;
      if (!await sidecarConfined(l.j, agentId)) return void 0;
      const p = (opts.spawn ?? cliSpawn)(["exec", "-i", l.j.Id, "node", "/app/src/vncpipe.mjs"]);
      let ended = false;
      const ends = [];
      const end = () => {
        if (ended) return;
        ended = true;
        for (const f of ends) f();
      };
      p.on("exit", end);
      p.stdout.on("end", end);
      p.stdin.on("error", end);
      return {
        write: (d) => {
          if (!ended) p.stdin.write(d);
        },
        onData: (fn) => {
          p.stdout.on("data", (d) => fn(d));
        },
        onEnd: (fn) => {
          ends.push(fn);
        },
        close: () => {
          try {
            p.stdin.end();
            p.kill();
          } catch {
          }
          end();
        }
      };
    },
    egressHold(agentId, hosts) {
      return serial("egress", () => egressHoldNow(agentId, hosts));
    },
    async browserControl(agentId, command, timeoutMs = 2e4) {
      const l = await lookup(agentId, "-browser");
      if (l.kind !== "ours") return void 0;
      if (!await sidecarConfined(l.j, agentId)) return void 0;
      const r = await exec(["exec", "-i", l.j.Id, "node", "/app/src/ctl.mjs"], `${JSON.stringify(command)}
`, timeoutMs);
      try {
        const j = JSON.parse(r.stdout.trim().split("\n").at(-1) ?? "");
        return typeof j === "object" && j !== null ? j : void 0;
      } catch {
        return void 0;
      }
    },
    async setLimits(agentId, l) {
      const name2 = await owned(agentId);
      await must(["update", "--cpus", num(l.cpus, "cpus"), "--memory", `${num(l.memoryMb, "memory")}m`, "--memory-swap", `${num(l.memoryMb, "memory")}m`, name2]);
    },
    async engine() {
      const r = await exec(["info", "--format", "{{.NCPU}} {{.MemTotal}}"], void 0, 15e3);
      const m = r.code === 0 ? /^([0-9]{1,4}) ([0-9]{1,16})$/.exec(r.stdout.trim()) : null;
      if (!m) return void 0;
      const cpus2 = Number(m[1]), memoryMb = Math.floor(Number(m[2]) / (1024 * 1024));
      return cpus2 > 0 && memoryMb > 0 ? { cpus: cpus2, memoryMb } : void 0;
    },
    async logs(agentId, tail) {
      return (await must(["logs", "--tail", String(Math.max(1, Math.floor(tail))), await owned(agentId)])).stdout;
    },
    exec: async (agentId, argv) => exec(["exec", await owned(agentId), ...argv])
  };
}
var AGENT_HEADROOM_MB = 512;
var UNIT = { b: 1, kib: 1024, mib: 1024 ** 2, gib: 1024 ** 3, tib: 1024 ** 4, kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12 };
function memUsages(out) {
  const res = [];
  for (const line of out.split("\n").map((x) => x.trim()).filter(Boolean)) {
    const m = /^[a-f0-9]{12,64}\s+([0-9]{1,12}(?:\.[0-9]{1,6})?)\s*([A-Za-z]{1,3})\s*\//.exec(line);
    const unit2 = m ? UNIT[m[2].toLowerCase()] : void 0;
    if (!m || unit2 === void 0) return void 0;
    res.push(Number(m[1]) * unit2);
  }
  return res;
}

// packages/server/src/adapters/file-credentials.ts
import { existsSync as existsSync3, mkdirSync as mkdirSync3, readFileSync as readFileSync2, readdirSync, rmSync as rmSync3, lstatSync, writeFileSync as writeFileSync3 } from "node:fs";
import { join as join3 } from "node:path";
function openFileCredentials(dataDir2, workspaceId2, platform2 = hostPlatform) {
  if (!isValidId(workspaceId2)) throw new Error("invalid workspace id");
  const root2 = join3(dataDir2, "credentials", workspaceId2);
  const KINDS = /* @__PURE__ */ new Set(["provider", "connector", "agent", "signin"]);
  const pathOf = (kind2) => {
    if (!KINDS.has(kind2)) throw new Error("invalid credential kind");
    return join3(root2, kind2);
  };
  const dirFor = (kind2) => {
    const d = pathOf(kind2);
    mkdirSync3(d, { recursive: true, mode: 448 });
    for (const p of [join3(dataDir2, "credentials"), root2, d]) makePrivate(p, platform2, { dir: true });
    return d;
  };
  const fileIn = (dir, name2) => {
    if (!isValidId(name2)) throw new Error("invalid credential name");
    return join3(dir, name2);
  };
  return {
    put(kind2, name2, secret) {
      const f = fileIn(dirFor(kind2), name2);
      const tmp = `${f}.tmp`;
      writeFileSync3(tmp, secret, { mode: 384 });
      makePrivate(tmp, platform2);
      renameWithRetry(tmp, f);
    },
    get(kind2, name2) {
      const f = fileIn(pathOf(kind2), name2);
      let st;
      try {
        st = lstatSync(f);
      } catch {
        return void 0;
      }
      if (!st.isFile()) throw new Error("credential is not a regular file");
      if (!isPrivate(f, platform2, st)) throw new Error("credential file permissions too open");
      return readFileSync2(f, "utf8");
    },
    remove(kind2, name2) {
      const f = fileIn(pathOf(kind2), name2);
      if (!existsSync3(f)) return false;
      rmSync3(f);
      return true;
    },
    list: (kind2) => {
      const d = pathOf(kind2);
      if (!existsSync3(d)) return [];
      return readdirSync(d).filter((n2) => isValidId(n2)).sort();
    }
  };
}

// packages/server/src/domain/lan-net.ts
import { BlockList, isIPv4, isIPv6 } from "node:net";
var NO_LAN_INTERFACE = "Home-network access needs a LAN interface: this machine's network is point-to-point (a cloud VM), so no device can reach it on a home network.";
var PRIVATE = (() => {
  const b = new BlockList();
  for (const [n2, p] of [["10.0.0.0", 8], ["172.16.0.0", 12], ["192.168.0.0", 16], ["169.254.0.0", 16]]) b.addSubnet(n2, p, "ipv4");
  b.addSubnet("fc00::", 7, "ipv6");
  return b;
})();
var LOOPBACK = (() => {
  const b = new BlockList();
  b.addSubnet("127.0.0.0", 8, "ipv4");
  b.addAddress("::1", "ipv6");
  b.addSubnet("0.0.0.0", 8, "ipv4");
  b.addAddress("::", "ipv6");
  return b;
})();
var TAILNET = (() => {
  const b = new BlockList();
  b.addSubnet("100.64.0.0", 10, "ipv4");
  return b;
})();

// packages/server/src/cli/ops.ts
import { createHash as createHash5 } from "node:crypto";
import { uptime } from "node:os";
import { existsSync as existsSync6, lstatSync as lstatSync2, mkdirSync as mkdirSync6, readFileSync as readFileSync5, realpathSync as realpathSync3, rmSync as rmSync5, statSync as statSync5, writeFileSync as writeFileSync6 } from "node:fs";
import { homedir } from "node:os";
import { basename, join as join7, relative, isAbsolute, resolve } from "node:path";

// packages/server/src/cli/engine.ts
import { chmodSync as chmodSync3, existsSync as existsSync4, mkdirSync as mkdirSync4, readFileSync as readFileSync3, realpathSync as realpathSync2, rmSync as rmSync4, statSync as statSync4, writeFileSync as writeFileSync4 } from "node:fs";
import { dirname, join as join4, win32 as win322 } from "node:path";
var COLIMA_PROFILE = "orcie";
var DOCKER_CONTEXT = `colima-${COLIMA_PROFILE}`;
var APP_START_MS = 12e4;
var PROBE_MS = 1e4;
var BREW_BIN_DIRS = ["/opt/homebrew/bin", "/usr/local/bin"];
var DOCKER_APPS = [
  { name: "Docker Desktop", app: "Docker.app", cli: "Docker.app/Contents/Resources/bin" },
  { name: "OrbStack", app: "OrbStack.app", cli: "OrbStack.app/Contents/MacOS/xbin" }
];
function findCommand(env, name2, extra = []) {
  return findOnPath(name2, { os: env.platform, path: env.path, pathext: env.pathext, exists: env.exists }, [...env.platform === "darwin" ? BREW_BIN_DIRS : [], ...extra]);
}
var winDockerDirs = (env) => env.programFiles ? [win322.join(env.programFiles, "Docker", "Docker", "resources", "bin")] : [];
var winDockerApp = (env) => env.programFiles ? win322.join(env.programFiles, "Docker", "Docker", "Docker Desktop.exe") : void 0;
var secs = (ms) => `${Math.max(1, Math.round(ms / 1e3))} s`;
async function offer(io, question) {
  if (io.yes) return true;
  if (!io.interactive) return false;
  return io.confirm(question, true);
}
var appCliDirs = (env) => DOCKER_APPS.flatMap((a) => [join4("/Applications", a.cli), join4(env.home, "Applications", a.cli)]);
async function ensureEngine(io, mode) {
  const { env } = io;
  let docker = findCommand(env, "docker", env.platform === "win32" ? winDockerDirs(env) : appCliDirs(env));
  const initialProbe = await probeResult(io, docker ?? "docker");
  const answers = () => probe(io, docker ?? "docker");
  if (initialProbe.ok) return { ok: true, how: "running" };
  if (env.platform === "linux") return { ok: false, fix: linuxFix(env.osRelease, docker !== void 0, initialProbe.stderr) };
  if (env.platform === "win32") return windowsEngine(io, docker, answers);
  if (env.platform !== "darwin") return { ok: false, fix: "Install Docker and start it, then run `orcie setup` again." };
  const colimaAt = findCommand(env, "colima");
  const ownProfile = colimaAt !== void 0 && await hasProfile(io, colimaAt);
  if (!ownProfile) {
    for (const a of DOCKER_APPS) {
      const app = [join4("/Applications", a.app), join4(env.home, "Applications", a.app)].find((p) => env.exists(p));
      if (!app) continue;
      io.log(`Starting ${a.name}\u2026`);
      const t02 = io.now();
      await io.run("open", ["-a", app]);
      docker = docker ?? findCommand(env, "docker", appCliDirs(env));
      while (io.now() - t02 < APP_START_MS) {
        if (await answers()) {
          io.log(`${a.name} is running (${secs(io.now() - t02)}).`);
          return { ok: true, how: a.app === "Docker.app" ? "docker-desktop" : "orbstack" };
        }
        await io.sleep(2e3);
      }
      return { ok: false, fix: `${a.name} didn't start within 2 minutes. Open it once yourself, then run \`orcie setup\` again.` };
    }
  }
  let colima = colimaAt;
  if (!colima || !docker) {
    if (io.cask) return { ok: false, fix: "Part of Orcie is missing from this install. Run `brew reinstall --cask automapal/tap/orcie`, then `orcie setup`." };
    if (mode === "up") return { ok: false, fix: "Orcie's engine isn't installed. Run `./orcie setup`." };
    const brew = findCommand(env, "brew");
    if (!brew) return { ok: false, fix: "Install Homebrew first (see brew.sh: one line in Terminal), then run `./orcie setup` again." };
    if (!await offer(io, "Install Orcie's engine (Colima and Docker, free, from Homebrew, no admin password) now?")) {
      return { ok: false, fix: "Orcie needs its engine. Install it with `brew install colima docker docker-buildx`, then run `./orcie setup` again." };
    }
    io.log("Installing Orcie's engine with Homebrew (this can take a few minutes)\u2026");
    const t02 = io.now();
    const r2 = await io.run(brew, ["install", "colima", "docker", "docker-buildx"], { inherit: true });
    if (r2.code !== 0) return { ok: false, fix: "Homebrew couldn't install Orcie's engine. Run `brew install colima docker docker-buildx` to see why." };
    io.log(`Installed (${secs(io.now() - t02)}).`);
    colima = findCommand(env, "colima");
    docker = findCommand(env, "docker");
    if (!colima || !docker) return { ok: false, fix: "Homebrew finished, but Orcie can't find its engine. Open a new Terminal window and run `./orcie setup` again." };
  }
  const size = recommendedVmSize(env.host);
  const args = ownProfile ? ["start", COLIMA_PROFILE] : ["start", COLIMA_PROFILE, "--cpu", String(size.cpus), "--memory", String(size.memGiB), "--disk", String(size.diskGiB), ...(env.darwinMajor ?? 0) >= 22 ? ["--vm-type", "vz"] : []];
  if (!ownProfile) io.log(`Orcie uses ${size.cpus} CPUs, ${size.memGiB} GB memory and ${size.diskGiB} GB disk; change it any time in Settings \u2192 Docker VM.`);
  io.log("Starting Orcie's engine\u2026");
  const t0 = io.now();
  const r = await io.run(colima, args);
  if (r.code !== 0) return { ok: false, fix: "Orcie's engine didn't start. Run `colima start orcie` to see why, then run setup again." };
  await io.run(docker, ["context", "use", DOCKER_CONTEXT]);
  pluginFolder(io);
  for (let i = 0; i < 30 && !await answers(); i++) await io.sleep(2e3);
  if (!await answers()) return { ok: false, fix: "Orcie's engine started but doesn't answer. Run `colima restart orcie`, then run setup again." };
  io.log(`Orcie's engine is running (${secs(io.now() - t0)}).`);
  return { ok: true, how: "colima", ...ownProfile ? {} : { size } };
}
async function probe(io, docker) {
  return (await probeResult(io, docker)).ok;
}
async function probeResult(io, docker) {
  let timer;
  const late = new Promise((res) => {
    timer = setTimeout(() => res({ ok: false, stderr: "" }), PROBE_MS + 1e3);
    timer.unref?.();
  });
  try {
    return await Promise.race([io.run(docker, ["version", "--format", "{{.Server.Version}}"], { timeoutMs: PROBE_MS }).then((r) => ({ ok: r.code === 0, stderr: r.stderr }), () => ({ ok: false, stderr: "" })), late]);
  } finally {
    clearTimeout(timer);
  }
}
async function hasProfile(io, colima) {
  const r = await io.run(colima, ["list", "--json"]);
  if (r.code !== 0) return false;
  return r.stdout.split("\n").some((l) => {
    try {
      return JSON.parse(l).name === COLIMA_PROFILE;
    } catch {
      return false;
    }
  });
}
function pluginFolder(io) {
  const dir = BREW_BIN_DIRS.map((b) => join4(b, "..", "lib/docker/cli-plugins")).find((d) => io.env.exists(join4(d, "docker-buildx")));
  if (!dir) return;
  const r = addPluginDir(io.env.home, dir);
  if (r === "broken") io.log(`~/.docker/config.json isn't valid JSON, so Orcie left it alone. Add "${dir}" to its "cliPluginsExtraDirs" list yourself.`);
  if (r === "unwritable") io.log(`Orcie couldn't write ~/.docker/config.json. Add "${dir}" to its "cliPluginsExtraDirs" list yourself.`);
  if (r === "added") io.log("Orcie told Docker where Homebrew keeps its build tool (in ~/.docker/config.json).");
}
function addPluginDir(home, dir) {
  let file = join4(home, ".docker", "config.json");
  try {
    file = realpathSync2(file);
  } catch {
  }
  const folder = dirname(file);
  let cfg = {};
  let mode = 384;
  if (existsSync4(file)) {
    let parsed;
    try {
      parsed = JSON.parse(readFileSync3(file, "utf8"));
    } catch {
      return "broken";
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return "broken";
    cfg = parsed;
    mode = statSync4(file).mode & 511;
  }
  const had = cfg["cliPluginsExtraDirs"];
  if (had !== void 0 && !(Array.isArray(had) && had.every((x) => typeof x === "string"))) return "broken";
  const list = had ?? [];
  if (list.includes(dir)) return "present";
  const tmp = join4(folder, `.config.json.orcie-${process.pid}`);
  try {
    mkdirSync4(folder, { recursive: true, mode: 448 });
    writeFileSync4(tmp, `${JSON.stringify({ ...cfg, cliPluginsExtraDirs: [...list, dir] }, null, 2)}
`, { mode });
    chmodSync3(tmp, mode);
    renameWithRetry(tmp, file);
  } catch {
    try {
      rmSync4(tmp, { force: true });
    } catch {
    }
    return "unwritable";
  }
  return "added";
}
function linuxFix(osRelease = "", dockerInstalled = false, dockerError = "") {
  const id = (osRelease.match(/^ID="?([a-z0-9._-]+)"?$/m)?.[1] ?? "").toLowerCase();
  const like = (osRelease.match(/^ID_LIKE="?([^"\n]+)"?$/m)?.[1] ?? "").toLowerCase();
  const is = (x) => id === x || like.split(/\s+/).includes(x);
  const after = "Then log out and back in, and run `./orcie setup` again.";
  if (dockerInstalled && (is("debian") || is("ubuntu"))) {
    if (/permission denied|access is denied/i.test(dockerError)) return `Docker is installed, but your user cannot access it. Add yourself to the docker group (sudo usermod -aG docker $USER), then log in again.`;
    return "Docker is installed but not running. Start Docker, then run `orcie setup` again.";
  }
  if (is("debian") || is("ubuntu")) return `Orcie needs Docker. Run these yourself (they need your password):
  sudo apt-get update
  sudo apt-get install -y docker.io
  sudo usermod -aG docker "$USER"
${after}`;
  if (is("fedora") || is("rhel") || is("centos")) return `Orcie needs Docker. Run these yourself (they need your password):
  sudo dnf install -y moby-engine
  sudo systemctl enable --now docker
  sudo usermod -aG docker "$USER"
${after}`;
  if (is("arch")) return `Orcie needs Docker. Run these yourself (they need your password):
  sudo pacman -S --needed docker
  sudo systemctl enable --now docker
  sudo usermod -aG docker "$USER"
${after}`;
  return `Orcie needs Docker. Install Docker Engine for your system (see docs.docker.com/engine/install), start it, and add yourself to the docker group. ${after}`;
}
async function windowsEngine(io, docker, answers) {
  const app = winDockerApp(io.env);
  if (!app || !io.env.exists(app) || !io.start) {
    return { ok: false, fix: docker ? "Docker isn't answering. Start Docker Desktop, wait until it says it is running, then run `orcie setup` again." : "Orcie needs Docker Desktop on Windows (with the WSL 2 engine). Install it from docker.com, start it once, then run `orcie setup` again." };
  }
  io.log("Starting Docker Desktop\u2026");
  const t0 = io.now();
  io.start(app, []);
  while (io.now() - t0 < APP_START_MS) {
    if (await answers()) {
      io.log(`Docker Desktop is running (${secs(io.now() - t0)}).`);
      return { ok: true, how: "docker-desktop" };
    }
    await io.sleep(2e3);
  }
  return { ok: false, fix: "Docker Desktop didn't start within 2 minutes. Open it once yourself, then run `orcie setup` again." };
}

// packages/server/src/cli/vm-harden.ts
import { createHash as createHash4 } from "node:crypto";
import { mkdirSync as mkdirSync5, readFileSync as readFileSync4, writeFileSync as writeFileSync5 } from "node:fs";
import { join as join5 } from "node:path";

// packages/server/src/cli/browser-profile.ts
var BROWSER_PROFILE_TEXT = [
  "# orcie-browser: moby docker-default (github.com/moby/profiles/apparmor v0.2.1, as in Docker 29.5.2) plus D58 below.",
  "abi <abi/4.0>,",
  "",
  "#include <tunables/global>",
  "",
  'profile "orcie-browser" flags=(attach_disconnected,mediate_deleted) {',
  "",
  "  #include <abstractions/base>",
  "",
  "  network,",
  "  # orcie-browser (D58): the two rules below are the only additions to docker-default, with the ABI above raised from 3.0 to",
  "  # 4.0. Chromium's sandbox needs user namespaces, which Ubuntu 24.04 restricts (kernel.apparmor_restrict_unprivileged_userns);",
  "  # the rule is honoured only under ABI 4.0 (under 3.0 the parser drops it). ABI 4.0 no longer counts unix sockets as",
  '  # "network", so `unix,` gives back what docker-default allows: the sidecar\'s MCP, X11, VNC and ctl sockets.',
  "  userns,",
  "  unix,",
  "  # Disallow AF_ALG (Linux kernel crypto API); see https://copy.fail/",
  "  deny network alg,",
  "  capability,",
  "  file,",
  "  umount,",
  "  # Host (privileged) processes may send signals to container processes.",
  "  signal (receive) peer=unconfined,",
  '  # runc may send signals to container processes (for "docker stop").',
  "  signal (receive) peer=runc,",
  '  # crun may send signals to container processes (for "docker stop" when used with crun OCI runtime).',
  "  signal (receive) peer=crun,",
  '  # dockerd may send signals to container processes (for "docker kill").',
  '  signal (receive) peer="unconfined",',
  "  # Container processes may send signals amongst themselves.",
  '  signal (send,receive) peer="orcie-browser",',
  "",
  "  deny @{PROC}/* w,   # deny write for all files directly in /proc (not in a subdir)",
  "  # deny write to files not in /proc/<number>/** or /proc/sys/**",
  "  deny @{PROC}/{[^1-9/],[^1-9/][^0-9/],[^1-9s/][^0-9y/][^0-9s/],[^1-9/][^0-9/][^0-9/][^0-9/]*}/** w,",
  "  deny @{PROC}/sys/[^k]** w,  # deny /proc/sys except /proc/sys/k* (effectively /proc/sys/kernel)",
  "  deny @{PROC}/sys/kernel/{?,??,[^s][^h][^m]**} w,  # deny everything except shm* in /proc/sys/kernel/",
  "  deny @{PROC}/sysrq-trigger rwklx,",
  "  deny @{PROC}/kcore rwklx,",
  "",
  "  deny mount,",
  "",
  "  deny /sys/[^f]*/** wklx,",
  "  deny /sys/f[^s]*/** wklx,",
  "  deny /sys/fs/[^c]*/** wklx,",
  "  deny /sys/fs/c[^g]*/** wklx,",
  "  deny /sys/fs/cg[^r]*/** wklx,",
  "  deny /sys/firmware/** rwklx,",
  "  deny /sys/devices/virtual/powercap/** rwklx,",
  "  deny /sys/kernel/security/** rwklx,",
  "",
  "  # allow processes within the container to trace each other,",
  "  # provided all other LSM and yama setting allow it.",
  '  ptrace (trace,tracedby,read,readby) peer="orcie-browser",',
  "}"
].join("\n") + "\n";

// packages/server/src/cli/vm-harden.ts
var BROWSER_PROFILE_SHA256 = "7f2e9f0112136a8d6f6496a3e466829bba5cc7d54c88b2160f104ebef9f05dee";
function shippedProfile(text = BROWSER_PROFILE_TEXT) {
  const bytes = Buffer.from(text, "utf8");
  return createHash4("sha256").update(bytes).digest("hex") === BROWSER_PROFILE_SHA256 ? bytes : void 0;
}
var GATEWAY_COMMENT = "orcie-host-gateway";
var vmStateFile = (dataDir2) => join5(dataDir2, "vm-hardening.json");
var GATEWAY_SCRIPT = [
  "set -e",
  "gw=$(getent ahostsv4 host.lima.internal | awk 'NR==1{print $1}')",
  '[ -n "$gw" ] || exit 3',
  `for t in iptables ip6tables; do command -v $t >/dev/null || continue; $t -S DOCKER-USER 2>/dev/null | grep -- '--comment ${GATEWAY_COMMENT}' | sed 's/^-A /-D /' | while read -r r; do $t $r; done; done`,
  `iptables -I DOCKER-USER -d "$gw/32" -m comment --comment ${GATEWAY_COMMENT} -j DROP`,
  "gw6=$(getent ahostsv6 host.lima.internal | awk '$1 !~ /^::ffff:/ {print $1; exit}')",
  `if [ -n "$gw6" ] && ip -6 addr show scope global | grep -q inet6 && command -v ip6tables >/dev/null; then ip6tables -I DOCKER-USER -d "$gw6/128" -m comment --comment ${GATEWAY_COMMENT} -j DROP; fi`,
  `iptables -S DOCKER-USER | grep -c -- '--comment ${GATEWAY_COMMENT}'`
].join("\n");
var profileScript = (b64) => `set -e
echo '${b64}' | base64 -d > /etc/apparmor.d/orcie-browser
apparmor_parser -r /etc/apparmor.d/orcie-browser`;
async function currentVm(io) {
  if (io.env.platform !== "darwin") return { kind: "other" };
  const colima = findCommand(io.env, "colima");
  if (!colima) return { kind: "other" };
  const ctx = await io.run("docker", ["context", "show"], { timeoutMs: 1e4 }).catch(() => ({ code: 1, stdout: "", stderr: "" }));
  const name2 = ctx.code === 0 ? ctx.stdout.trim() : "";
  if (name2 === DOCKER_CONTEXT) return { kind: "own", colima, profile: COLIMA_PROFILE };
  const m = /^colima(?:-([A-Za-z0-9._-]{1,64}))?$/.exec(name2);
  return m ? { kind: "shared", colima, profile: m[1] ?? "default" } : { kind: "other" };
}
var consentFile = (dataDir2) => join5(dataDir2, "vm-consent.json");
function readConsent(dataDir2) {
  try {
    const j = JSON.parse(readFileSync4(consentFile(dataDir2), "utf8"));
    return Object.fromEntries(Object.entries(j).filter((e) => typeof e[1] === "boolean"));
  } catch {
    return {};
  }
}
function writeConsent(dataDir2, profile, allowed) {
  mkdirSync5(dataDir2, { recursive: true, mode: 448 });
  writeFileSync5(consentFile(dataDir2), JSON.stringify({ ...readConsent(dataDir2), [profile]: allowed }), { mode: 384 });
}
var consentQuestion = (profile) => `Let Orcie load its browser's security profile (AppArmor) into your Colima VM "${profile}"? Without it, agents work with their browser off. It changes nothing else in that VM.`;
var sshIn = (io, colima, profile, script) => io.run(colima, ["ssh", "-p", profile, "--", "sudo", "sh", "-c", script], { timeoutMs: 6e4 }).catch(() => ({ code: 1, stdout: "", stderr: "" }));
function verifiedProfile(io, text) {
  const bytes = shippedProfile(text);
  if (bytes === void 0) {
    io.log(`The browser's security profile in this install differs from the one Orcie shipped, so it was not loaded and the browser stays off. Reinstall Orcie (brew reinstall --cask automapal/tap/orcie) to restore it.`);
    return "refused";
  }
  return { b64: bytes.toString("base64") };
}
var UNLOAD_SCRIPT = "set -e\nif [ -f /etc/apparmor.d/orcie-browser ]; then apparmor_parser -R /etc/apparmor.d/orcie-browser || true; rm -f /etc/apparmor.d/orcie-browser; fi";
async function unloadShared(io, dataDir2) {
  const vm = await currentVm(io);
  if (vm.kind !== "shared" || readConsent(dataDir2)[vm.profile] !== true) return "skipped";
  const others = await io.run("docker", ["ps", "-aq", "--filter", "label=com.automapal.orcie.browser"], { timeoutMs: 15e3 }).catch(() => ({ code: 1, stdout: "x", stderr: "" }));
  if (others.code !== 0 || others.stdout.trim() !== "") return "skipped";
  return (await sshIn(io, vm.colima, vm.profile, UNLOAD_SCRIPT)).code === 0 ? "unloaded" : "failed";
}
async function hardenVm(io, root2, dataDir2, o = {}) {
  const vm = await currentVm(io);
  if (vm.kind === "other") {
    save(dataDir2, { own: false });
    return { own: false };
  }
  const load = async () => {
    const v = verifiedProfile(io, o.profileText);
    if (typeof v === "string") return v;
    const ok = (await sshIn(io, vm.colima, vm.profile, profileScript(v.b64))).code === 0;
    if (!ok) io.log("Orcie couldn't load the browser's security profile in its VM, so agents answer with their browser off. `orcie doctor` shows the command.");
    return ok ? "loaded" : "failed";
  };
  if (vm.kind === "shared") {
    let consent = readConsent(dataDir2)[vm.profile];
    if (consent === void 0 && o.ask && (io.yes || io.interactive)) {
      consent = io.yes ? true : await io.confirm(consentQuestion(vm.profile), false);
      writeConsent(dataDir2, vm.profile, consent);
    }
    const r2 = { own: false, shared: vm.profile, ...consent === void 0 ? {} : { consent }, ...consent ? { profile: await load() } : {} };
    save(dataDir2, r2);
    return r2;
  }
  const profile = await load();
  const g = await sshIn(io, vm.colima, vm.profile, GATEWAY_SCRIPT);
  const gateway = g.code === 0 && g.stdout.trim().split("\n").at(-1) === "1" ? "on" : "failed";
  if (gateway === "failed") io.log("Warning: Orcie couldn't block its agents from this computer's localhost (the VM firewall rule). Orcie runs anyway; its own pages still need your sign-in. `orcie doctor` shows more.");
  const r = { own: true, profile, gateway };
  save(dataDir2, r);
  return r;
}
function save(dataDir2, r) {
  try {
    writeFileSync5(vmStateFile(dataDir2), JSON.stringify({ ...r, at: (/* @__PURE__ */ new Date()).toISOString() }), { mode: 384 });
  } catch {
  }
}
function readVmHardening(dataDir2) {
  try {
    return JSON.parse(readFileSync4(vmStateFile(dataDir2), "utf8"));
  } catch {
    return void 0;
  }
}

// packages/server/src/adapters/tailscale-cli.ts
import { existsSync as existsSync5 } from "node:fs";
import { delimiter, join as join6 } from "node:path";
var MAC_APP_CLI = "/Applications/Tailscale.app/Contents/MacOS/Tailscale";
function findTailscale(env = process.env, platform2 = process.platform, exists = existsSync5) {
  for (const dir of (env["PATH"] ?? "").split(delimiter)) {
    if (!dir) continue;
    const p = join6(dir, platform2 === "win32" ? "tailscale.exe" : "tailscale");
    if (exists(p)) return p;
  }
  if (platform2 === "darwin" && exists(MAC_APP_CLI)) return MAC_APP_CLI;
  return void 0;
}

// packages/server/src/domain/tailscale.ts
function proxyPort(target) {
  if (typeof target !== "string") return void 0;
  let t = target.trim().toLowerCase();
  if (/^\d{1,5}$/.test(t)) return Number(t);
  t = t.replace(/^https?(\+insecure)?:\/\//, "");
  t = t.replace(/\/.*$/, "");
  const m = /^(127\.0\.0\.1|localhost|\[::1\]):(\d{1,5})$/.exec(t);
  return m ? Number(m[2]) : void 0;
}
var obj = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : void 0;
function servedPointsAt(status2, port) {
  const web = obj(obj(status2)?.["Web"]);
  if (!web) return [];
  const out = [];
  for (const [hostPort, v] of Object.entries(web)) {
    const handlers = obj(obj(v)?.["Handlers"]);
    if (!handlers) continue;
    if (Object.values(handlers).some((h) => proxyPort(obj(h)?.["Proxy"]) === port)) out.push(hostPort);
  }
  return out;
}
function funnelReaches(status2, port) {
  const allow = obj(obj(status2)?.["AllowFunnel"]);
  if (!allow) return false;
  const ours = new Set(servedPointsAt(status2, port));
  return Object.entries(allow).some(([hostPort, on]) => on === true && ours.has(hostPort));
}
function pointsHere(status2, name2, port) {
  return servedPointsAt(status2, port).includes(`${name2}:443`);
}
var TAILSCALE_NAME_RE = /^(?=.{8,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2,}ts\.net$/;

// packages/server/src/domain/disk-cleanup.ts
var CLEANUP_EVERY_MS = 7 * 24 * 60 * 60 * 1e3;
var CHECK_EVERY_MS = 60 * 60 * 1e3;
var EARLY_CLEANUP_MS = 24 * 60 * 60 * 1e3;

// packages/server/src/domain/agent-containers.ts
var IMAGE_BUILD_LABEL = "com.automapal.orcie.version";

// packages/server/src/cli/server-install.ts
import { dirname as dirname2 } from "node:path";
var SERVER_USER = "orcie";
var SERVER_HOME = "/var/lib/orcie";
var SERVER_DATA = `${SERVER_HOME}/data`;
var SERVER_CONFIG = `${SERVER_HOME}/config`;
var SERVER_ETC = "/etc/orcie";
var SERVER_ENV_FILE = `${SERVER_ETC}/orcie.env`;
var SERVER_UNIT_FILE = "/etc/systemd/system/orcie.service";
var DEFAULT_PORT = 8088;
function serverStartRefusal(env) {
  if (env["ORCIE_SERVER_MODE"] !== "1" || env["INVOCATION_ID"] || env["ORCIE_FIRST_RUN"] === "1") return void 0;
  return "This Orcie runs as a system service, and only the service starts it: use `sudo orcie up` (or `sudo orcie restart`). Nothing was started.";
}
var HARDENING = ["NoNewPrivileges=yes", "ProtectSystem=strict", `ReadWritePaths=${SERVER_HOME}`, "ProtectHome=yes", "PrivateTmp=yes"];
var unsafeForUnit = (v) => /["\\$%`\s]/.test(v);
function unitPath(nodeDir) {
  return [.../* @__PURE__ */ new Set(["/usr/local/sbin", "/usr/local/bin", "/usr/sbin", "/usr/bin", "/sbin", "/bin", nodeDir])].join(":");
}
function isSnap(real2) {
  return real2 !== void 0 && (real2.startsWith("/snap/") || /(^|\/)snap$/.test(real2));
}
function unitDocker(io) {
  const docker = systemBin("docker", io.path, io.exists);
  return docker.startsWith("/") ? docker : void 0;
}
function serverEnvFile(port, workspace = "default", diskLimit = true) {
  return `ORCIE_DATA_DIR=${SERVER_DATA}
ORCIE_WORKSPACE=${workspace}
ORCIE_PORT=${port}
ORCIE_SERVER_MODE=1
${diskLimit ? "" : "ORCIE_DISK_LIMIT=0\n"}`;
}
var APPARMOR_FILE = "/etc/apparmor.d/orcie-browser";
function serverUnit(launcher, path) {
  return `[Unit]
Description=Orcie (team server)
After=network-online.target docker.service
Wants=network-online.target docker.service

[Service]
Type=simple
User=${SERVER_USER}
Group=${SERVER_USER}
EnvironmentFile=${SERVER_ENV_FILE}
Environment="HOME=${SERVER_HOME}"
Environment="XDG_CONFIG_HOME=${SERVER_CONFIG}"
Environment="PATH=${path}"
ExecStartPre=-+/usr/sbin/apparmor_parser -r ${APPARMOR_FILE}
ExecStart="${launcher}" watch
Restart=always
RestartSec=10
TimeoutStopSec=45
UMask=0077
${HARDENING.join("\n")}
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
`;
}
function supportedOs(osRelease) {
  const f = (k) => new RegExp(`^${k}="?([^"\\n]*)"?$`, "m").exec(osRelease)?.[1];
  const id = f("ID"), v = f("VERSION_ID");
  return id === "ubuntu" && (v === "22.04" || v === "24.04") || id === "debian" && v === "12";
}
function rootMeansServer(platform2, uid) {
  return platform2 === "linux" && uid === 0;
}
async function diskLimitUnsupported(io) {
  const info = await io.run("docker", ["info", "--format", "{{json .SecurityOptions}}"]);
  if (info.code === 0 && /rootless/.test(info.stdout)) return "Docker runs rootless here, so it can't attach a loop device.";
  if (!io.exists("/dev/loop-control")) await io.run("modprobe", ["loop"]);
  if (!io.exists("/dev/loop-control")) return "this kernel has no loop device support (/dev/loop-control).";
  return void 0;
}
function systemBin(cmd2, path, exists) {
  if (cmd2.includes("/")) return cmd2;
  for (const d of path.split(":")) if (d.startsWith("/") && exists(`${d}/${cmd2}`)) return `${d}/${cmd2}`;
  return cmd2;
}
var onSystemPath = (io) => ({ ...io, run: (cmd2, args, opts) => io.run(systemBin(cmd2, io.path, io.exists), args, opts) });
var REINSTALL = "curl -fsSL https://orcie.automapal.com/releases/install.sh | sudo sh";
var DROP_ENV = ["-u", "ORCIE_IMAGE_CONTEXT", "-u", "ORCIE_WEB_DIR", "-u", "XDG_CACHE_HOME", "-u", "XDG_DATA_HOME"];
function unsafeParent(root2, stat) {
  const above = [];
  for (let d = dirname2(root2); ; d = dirname2(d)) {
    above.unshift(d);
    if (dirname2(d) === d) break;
  }
  return above.find((d) => {
    const st = stat(d);
    return st === void 0 || st.uid !== 0 || (st.mode & 18) !== 0;
  });
}
async function serverSetup(given, flags = {}) {
  const io = onSystemPath(given);
  const say = io.log;
  if (io.platform === "darwin") {
    say("--server is for a Linux box. On a Mac, run `orcie setup`. Nothing changed.");
    return 1;
  }
  if (io.platform === "win32") {
    say("--server is for a Linux box (Ubuntu, Debian). On Windows, run `orcie setup`. Nothing changed.");
    return 1;
  }
  if (io.platform !== "linux") {
    say("--server works on Ubuntu 22.04/24.04 and Debian 12. Nothing changed.");
    return 1;
  }
  if (io.uid !== 0) {
    say("This installs a system service: run `sudo orcie setup`. Nothing changed.");
    return 1;
  }
  if (!supportedOs(io.read("/etc/os-release") ?? "") || !["x64", "arm64"].includes(io.arch)) {
    say("--server supports Ubuntu 22.04/24.04 and Debian 12 on x86_64 or arm64. Nothing changed.");
    return 1;
  }
  if (!io.interactive && flags.yes !== true) {
    say("There is no terminal to ask on: run it again with --yes to go ahead. Nothing changed.");
    return 1;
  }
  if (!io.exists("/run/systemd/system")) {
    say("This box does not run systemd, which the service needs. Nothing changed.");
    return 1;
  }
  if (/^\/(home|root)(\/|$)/.test(io.root) || /^\/(home|root)(\/|$)/.test(io.launcher)) {
    say(`Orcie is installed under ${io.root}, which the service can't read (it runs with home folders hidden). Install it system-wide with ${REINSTALL} (it installs to /opt/orcie and /usr/local/bin as root), then run sudo orcie setup. Nothing changed.`);
    return 1;
  }
  const prog = io.stat(io.root);
  if (prog === void 0 || prog.uid !== 0 || (prog.mode & 18) !== 0) {
    say(`The program folder ${io.root} must be owned by root and not writable by anyone else, so the service user can't change the code it runs. Install it as root (${REINSTALL}, which installs to /opt/orcie and /usr/local/bin as root). Nothing changed.`);
    return 1;
  }
  const parent = unsafeParent(io.root, io.stat);
  if (parent !== void 0) {
    say(`The folder ${parent}, above the program folder ${io.root}, must be owned by root and not writable by anyone else, or another user could swap in their own code. Make it root's (sudo chown root:root ${parent}; sudo chmod go-w ${parent}) or reinstall as root (${REINSTALL}). Nothing changed.`);
    return 1;
  }
  const bad = [io.launcher, io.path].find(unsafeForUnit);
  if (bad !== void 0) {
    say(`A path has a character a systemd unit can't hold safely (${JSON.stringify(bad)}). Nothing changed.`);
    return 1;
  }
  if (flags.port !== void 0 && !(Number.isInteger(flags.port) && flags.port >= 1024 && flags.port <= 65535)) {
    say("--port must be 1024 to 65535. Nothing changed.");
    return 1;
  }
  const docker = unitDocker(io);
  const real2 = docker === void 0 ? void 0 : io.realpath?.(docker);
  if (docker !== void 0 && real2 !== docker && isSnap(real2)) {
    say(`Docker here is the snap (${docker} is a link to ${real2}). The service runs with NoNewPrivileges, which stops snap programs from starting, so Orcie could not use it. Remove the link and the snap (snap remove docker), install Docker from the distro's packages (apt install docker.io) or Docker's own (docker-ce), and run setup again. Nothing changed.`);
    return 1;
  }
  if (docker === void 0 && io.exists("/snap/bin/docker")) {
    say("Docker here is the snap (/snap/bin/docker). The service runs with NoNewPrivileges, which stops snap programs from starting, so Orcie could not use it. Remove it (snap remove docker), install Docker from the distro's packages (apt install docker.io) or Docker's own (docker-ce), and run setup again. Nothing changed.");
    return 1;
  }
  if (docker === void 0 || (await io.run(docker, ["--version"])).code !== 0) {
    say(`Docker is not installed where the service looks (${io.path}). Install it from the distro's packages (apt install docker.io) and run setup again. Nothing changed.`);
    return 1;
  }
  const step = async (label, work) => {
    const r = await work();
    if (r === false) {
      say(`FAILED ${label}`);
      return false;
    }
    say(`${typeof r === "string" ? r : "done  "} ${label}`);
    return true;
  };
  const sh = async (cmd2, args) => (await io.run(cmd2, args)).code === 0;
  if (!await step(`system user ${SERVER_USER}`, async () => {
    if ((await io.run("id", ["-u", SERVER_USER])).code === 0) return "kept  ";
    return sh("useradd", ["--system", "--user-group", "--home-dir", SERVER_HOME, "--no-create-home", "--shell", "/usr/sbin/nologin", SERVER_USER]);
  })) return 1;
  if (!await step(`${SERVER_USER} in the docker group`, async () => {
    if ((await io.run("getent", ["group", "docker"])).code !== 0) return false;
    const groups = (await io.run("id", ["-nG", SERVER_USER])).stdout.split(/\s+/);
    if (groups.includes("docker")) return "kept  ";
    return sh("usermod", ["-aG", "docker", SERVER_USER]);
  })) return 1;
  say(`Note: the docker group is root-equivalent on this box, so ${SERVER_USER} can do anything root can through Docker. That is accepted for v1; rootless Docker is a later option.`);
  const port = flags.port ?? Number(/^ORCIE_PORT=(\d+)$/m.exec(io.read(SERVER_ENV_FILE) ?? "")?.[1] ?? DEFAULT_PORT);
  if (!await step(`data folder ${SERVER_DATA} and config folder ${SERVER_CONFIG} (0700, ${SERVER_USER})`, async () => {
    for (const d of [SERVER_HOME, SERVER_DATA, SERVER_CONFIG]) {
      io.mkdir(d, 448);
      if (!await sh("chown", [`${SERVER_USER}:${SERVER_USER}`, d]) || !await sh("chmod", ["700", d])) return false;
    }
    return true;
  })) return 1;
  const noDisk = await diskLimitUnsupported(io);
  if (noDisk !== void 0) say(`Note: per-agent disk limits are off: ${noDisk} Agents share the data folder's space. Fix it and run setup again to turn them on.`);
  const env = serverEnvFile(port, "default", noDisk === void 0);
  if (!await step(`env file ${SERVER_ENV_FILE} (0600, ${SERVER_USER})`, async () => {
    if (io.read(SERVER_ENV_FILE) === env) return "kept  ";
    io.mkdir(dirname2(SERVER_ENV_FILE), 493);
    io.write(SERVER_ENV_FILE, env, 384);
    return await sh("chown", [`${SERVER_USER}:${SERVER_USER}`, SERVER_ENV_FILE]) && await sh("chmod", ["600", SERVER_ENV_FILE]);
  })) return 1;
  const unitText = serverUnit(io.launcher, io.path);
  const unitChanged = io.read(SERVER_UNIT_FILE) !== unitText;
  if (!await step(`unit ${SERVER_UNIT_FILE}`, async () => {
    if (!unitChanged) return "kept  ";
    io.write(SERVER_UNIT_FILE, unitText, 420);
    return sh("systemctl", ["daemon-reload"]);
  })) return 1;
  let loaded = false;
  if (io.exists("/sys/kernel/security/apparmor") && await step(`browser AppArmor profile ${APPARMOR_FILE}`, async () => {
    const shipped = shippedProfile(io.profileText);
    if (shipped === void 0) return "refused  (differs from the shipped profile; reinstall Orcie)";
    const bytes = shipped.toString("utf8");
    if (!systemBin("apparmor_parser", io.path, io.exists).includes("/")) return "skipped  (apparmor_parser is not installed: install the apparmor package, then run this command again)";
    io.mkdir(dirname2(APPARMOR_FILE), 493);
    if (io.read(APPARMOR_FILE) !== bytes) io.write(APPARMOR_FILE, bytes, 420);
    loaded = await sh("apparmor_parser", ["-r", APPARMOR_FILE]);
    return loaded ? "loaded  " : "failed  (the browser stays off; run `sudo apparmor_parser -r " + APPARMOR_FILE + "`)";
  }) && !loaded) say("The browser profile was not loaded; agents answer with their browser off.");
  const asUser = (args) => io.run("runuser", ["-u", SERVER_USER, "--", "env", ...DROP_ENV, `HOME=${SERVER_HOME}`, `XDG_CONFIG_HOME=${SERVER_CONFIG}`, `ORCIE_DATA_DIR=${SERVER_DATA}`, "ORCIE_WORKSPACE=default", `ORCIE_PORT=${port}`, "ORCIE_SERVER_MODE=1", "ORCIE_FIRST_RUN=1", ...noDisk === void 0 ? [] : ["ORCIE_DISK_LIMIT=0"], `PATH=${io.path}`, io.launcher, ...args], { inherit: true });
  await io.run("systemctl", ["stop", "orcie.service"]);
  say("\nNow the first-run steps, as the orcie user (AI sign-in, then the name and two-step)...");
  if ((await asUser(["setup", "--docker", `--port=${port}`, ...flags.yes ? ["--yes"] : []])).code !== 0) {
    say("Setup as orcie did not finish. The service is not started; fix the message above and run this command again.");
    return 1;
  }
  if (flags.name !== void 0 && (await asUser(["public", "on", flags.name])).code !== 0) {
    say(`Could not set the name ${flags.name}. Run \`sudo orcie public on <name>\` later.`);
  }
  await asUser(["down"]);
  io.remove(`${SERVER_DATA}/stopped`);
  if (!await step("service enabled and started", async () => await sh("systemctl", ["enable", "--now", "orcie.service"]))) return 1;
  say("\nWaiting for the Orcie service to answer (up to 60 s)...");
  if ((await asUser(["wait", "--timeout=60"])).code !== 0) {
    say("The Orcie service didn't answer within 60 s. See why with `sudo journalctl -u orcie.service -n 50 --no-pager`, then run `sudo orcie restart` and `sudo orcie lan link`.");
    return 1;
  }
  let linked = false;
  if (flags.yes !== true && io.interactive) {
    say("\nOptional: link this server to your Automapal account (Google or email) for an encrypted https address on your home network.");
    linked = (await asUser(["connect", "--from-setup", ...flags.name !== void 0 ? [`--name=${flags.name}`] : []])).code === 0;
    if (!linked) say("Not linked to the cloud; setup goes on with a plain-http link.");
  }
  const on = (await asUser(["lan", "on", "--wait"])).code === 0;
  const got = on ? await io.run("runuser", ["-u", SERVER_USER, "--", "env", ...DROP_ENV, `HOME=${SERVER_HOME}`, `XDG_CONFIG_HOME=${SERVER_CONFIG}`, `ORCIE_DATA_DIR=${SERVER_DATA}`, "ORCIE_WORKSPACE=default", `ORCIE_PORT=${port}`, "ORCIE_SERVER_MODE=1", "ORCIE_FIRST_RUN=1", `PATH=${io.path}`, io.launcher, "lan", "link", "--url"]) : void 0;
  const urls = (got?.stdout ?? "").trim().split("\n").map((l) => l.trim()).filter((l) => /^https?:\/\/\S+$/.test(l));
  const noLan = got !== void 0 && got.code !== 0 && got.stdout.includes(NO_LAN_INTERFACE);
  const link = got?.code === 0 ? got.stdout.trim().split("\n").map((l) => l.trim()).filter((l) => /^https?:\/\/\S+$/.test(l)).at(-1) : void 0;
  if (noLan && got?.code === 2 && urls.length) {
    say(`
${NO_LAN_INTERFACE}`);
    say(`Open Orcie from anywhere: ${urls.at(-1)} (you sign in with your Automapal account).`);
  } else if (noLan) {
    say(`
${NO_LAN_INTERFACE} Orcie runs on http://127.0.0.1:${port}; from another computer use an SSH tunnel (\`ssh -L ${port}:127.0.0.1:${port} <this box>\`), then open this link there:`);
    await asUser(["signin"]);
  } else if (link) {
    say(`
Open this on any device on your network: ${link}`);
    say("It works once, within 10 minutes. `sudo orcie lan link` gives a new one.");
  } else {
    say(`
Home network access is not on (see above). Orcie runs on http://127.0.0.1:${port}; from another computer use an SSH tunnel (\`ssh -L ${port}:127.0.0.1:${port} <this box>\`), then open this link there:`);
    await asUser(["signin"]);
  }
  if (!linked && !link?.startsWith("https://") && !(noLan && got?.code === 2 && urls.length)) say("Not linked to the cloud, so the link is plain http: run `sudo orcie connect` to get the https link.");
  say("Next: sign in to an AI provider on the page (Settings \u2192 AI providers). `sudo orcie status` shows the service; run later commands with `sudo orcie <command>`.");
  return 0;
}
function serverNamespace(io) {
  try {
    const n2 = JSON.parse(io.read(`${SERVER_DATA}/settings.json`) ?? "").dockerNamespace;
    return typeof n2 === "string" && /^[a-z0-9]{1,40}$/.test(n2) ? n2 : void 0;
  } catch {
    return void 0;
  }
}
async function serverUninstall(given, flags = {}) {
  const io = onSystemPath(given);
  const say = io.log;
  if (io.platform !== "linux") {
    say(io.platform === "win32" ? "--server is for a Linux box; there is no server install on Windows. Nothing changed." : "--server is for a Linux box. Nothing changed.");
    return 1;
  }
  if (io.uid !== 0) {
    say("Run `sudo orcie uninstall --server`. Nothing changed.");
    return 1;
  }
  if (!io.exists(SERVER_ENV_FILE) && !io.exists(SERVER_UNIT_FILE)) {
    say("There is no server install here. Nothing changed.");
    return 1;
  }
  if (flags.purge === true) {
    if (!io.interactive) {
      say("--purge asks you to type the user name, and there is no terminal. Nothing changed.");
      return 1;
    }
    if ((await io.ask(`This deletes ${SERVER_HOME} (every agent, memory and key) and the ${SERVER_USER} user. Type ${SERVER_USER} to go on`)).trim() !== SERVER_USER) {
      say("Not confirmed. Nothing changed.");
      return 1;
    }
  }
  if (io.exists(SERVER_UNIT_FILE)) {
    await io.run("systemctl", ["disable", "--now", "orcie.service"]);
    io.remove(SERVER_UNIT_FILE);
    say(`removed ${SERVER_UNIT_FILE}`);
    await io.run("systemctl", ["daemon-reload"]);
  }
  const ns = serverNamespace(io);
  if (ns !== void 0) {
    const r = await createDockerRuntime({ workspaceId: ns, exec: (argv) => io.run("docker", argv) }).removeWorkspace?.({ volumes: flags.purge === true }).catch(() => void 0);
    const f = `--filter label=${WORKSPACE_LABEL}=${ns}`;
    const hint = `docker rm --force $(docker ps --all --quiet ${f}); docker network rm $(docker network ls --quiet ${f})${flags.purge ? `; docker volume rm $(docker volume ls --quiet ${f})` : ""}`;
    say(r ? `removed ${r.containers} agent container(s), ${r.networks} network(s)${flags.purge ? `, ${r.volumes} volume(s)` : "; their volumes are kept with the data"}` : `Docker didn't answer, so the agents' containers are left as they are. Once it runs, remove them with: ${hint}`);
    if (r?.left) say(`Docker didn't remove everything: ${r.left.join(", ")} left. Check that Docker is running, then remove them with: ${hint}`);
  }
  if (io.exists(SERVER_ENV_FILE)) {
    io.remove(SERVER_ENV_FILE);
    say(`removed ${SERVER_ENV_FILE}`);
  }
  if (io.exists(APPARMOR_FILE)) {
    await io.run("apparmor_parser", ["-R", APPARMOR_FILE]);
    io.remove(APPARMOR_FILE);
    say(`removed ${APPARMOR_FILE}`);
  }
  if (flags.purge === true) {
    io.remove(SERVER_HOME, true);
    say(`removed ${SERVER_HOME}`);
    if ((await io.run("userdel", [SERVER_USER])).code === 0) say(`removed user ${SERVER_USER}`);
  } else say(`kept ${SERVER_HOME} and the ${SERVER_USER} user (add --purge to remove them).`);
  if (io.exists(SERVER_ETC)) say((await io.run("rmdir", [SERVER_ETC])).code === 0 ? `removed ${SERVER_ETC}` : `kept ${SERVER_ETC} (it has other files in it)`);
  if (flags.purge === true) {
    const img = await removeOrcieImages(io);
    say(img === void 0 ? "Docker didn't answer, so Orcie's images are left as they are." : img.kept ? `removed ${img.removed} Orcie image(s); kept ${img.kept} a container still uses` : `removed ${img.removed} Orcie image(s)`);
  }
  return 0;
}
var ORCIE_IMAGE_NAME = /^orcie-(agent|agent-codex|agent-gemini|browser|connectors):[A-Za-z0-9_.-]+$/;
async function removeOrcieImages(io) {
  const ls = await io.run("docker", ["image", "ls", "--format", "{{.Repository}}:{{.Tag}}"]).catch(() => void 0);
  if (ls?.code !== 0) return void 0;
  let removed = 0;
  let kept = 0;
  for (const n2 of ls.stdout.split("\n").map((x) => x.trim()).filter((x) => ORCIE_IMAGE_NAME.test(x))) {
    const b = await io.run("docker", ["image", "inspect", "--format", `{{ index .Config.Labels "${IMAGE_BUILD_LABEL}" }}`, n2]);
    const build2 = b.code === 0 ? b.stdout.trim() : "";
    if (!build2 || build2 === "<no value>") continue;
    if ((await io.run("docker", ["image", "rm", n2])).code === 0) removed++;
    else kept++;
  }
  return { removed, kept };
}

// node_modules/qrcode-generator/dist/qrcode.mjs
var qrcode = function(typeNumber, errorCorrectionLevel) {
  const PAD0 = 236;
  const PAD1 = 17;
  let _typeNumber = typeNumber;
  const _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
  let _modules = null;
  let _moduleCount = 0;
  let _dataCache = null;
  const _dataList = [];
  const _this = {};
  const makeImpl = function(test, maskPattern) {
    _moduleCount = _typeNumber * 4 + 17;
    _modules = (function(moduleCount) {
      const modules = new Array(moduleCount);
      for (let row = 0; row < moduleCount; row += 1) {
        modules[row] = new Array(moduleCount);
        for (let col = 0; col < moduleCount; col += 1) {
          modules[row][col] = null;
        }
      }
      return modules;
    })(_moduleCount);
    setupPositionProbePattern(0, 0);
    setupPositionProbePattern(_moduleCount - 7, 0);
    setupPositionProbePattern(0, _moduleCount - 7);
    setupPositionAdjustPattern();
    setupTimingPattern();
    setupTypeInfo(test, maskPattern);
    if (_typeNumber >= 7) {
      setupTypeNumber(test);
    }
    if (_dataCache == null) {
      _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
    }
    mapData(_dataCache, maskPattern);
  };
  const setupPositionProbePattern = function(row, col) {
    for (let r = -1; r <= 7; r += 1) {
      if (row + r <= -1 || _moduleCount <= row + r) continue;
      for (let c = -1; c <= 7; c += 1) {
        if (col + c <= -1 || _moduleCount <= col + c) continue;
        if (0 <= r && r <= 6 && (c == 0 || c == 6) || 0 <= c && c <= 6 && (r == 0 || r == 6) || 2 <= r && r <= 4 && 2 <= c && c <= 4) {
          _modules[row + r][col + c] = true;
        } else {
          _modules[row + r][col + c] = false;
        }
      }
    }
  };
  const getBestMaskPattern = function() {
    let minLostPoint = 0;
    let pattern = 0;
    for (let i = 0; i < 8; i += 1) {
      makeImpl(true, i);
      const lostPoint = QRUtil.getLostPoint(_this);
      if (i == 0 || minLostPoint > lostPoint) {
        minLostPoint = lostPoint;
        pattern = i;
      }
    }
    return pattern;
  };
  const setupTimingPattern = function() {
    for (let r = 8; r < _moduleCount - 8; r += 1) {
      if (_modules[r][6] != null) {
        continue;
      }
      _modules[r][6] = r % 2 == 0;
    }
    for (let c = 8; c < _moduleCount - 8; c += 1) {
      if (_modules[6][c] != null) {
        continue;
      }
      _modules[6][c] = c % 2 == 0;
    }
  };
  const setupPositionAdjustPattern = function() {
    const pos = QRUtil.getPatternPosition(_typeNumber);
    for (let i = 0; i < pos.length; i += 1) {
      for (let j = 0; j < pos.length; j += 1) {
        const row = pos[i];
        const col = pos[j];
        if (_modules[row][col] != null) {
          continue;
        }
        for (let r = -2; r <= 2; r += 1) {
          for (let c = -2; c <= 2; c += 1) {
            if (r == -2 || r == 2 || c == -2 || c == 2 || r == 0 && c == 0) {
              _modules[row + r][col + c] = true;
            } else {
              _modules[row + r][col + c] = false;
            }
          }
        }
      }
    }
  };
  const setupTypeNumber = function(test) {
    const bits = QRUtil.getBCHTypeNumber(_typeNumber);
    for (let i = 0; i < 18; i += 1) {
      const mod = !test && (bits >> i & 1) == 1;
      _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
    }
    for (let i = 0; i < 18; i += 1) {
      const mod = !test && (bits >> i & 1) == 1;
      _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
    }
  };
  const setupTypeInfo = function(test, maskPattern) {
    const data = _errorCorrectionLevel << 3 | maskPattern;
    const bits = QRUtil.getBCHTypeInfo(data);
    for (let i = 0; i < 15; i += 1) {
      const mod = !test && (bits >> i & 1) == 1;
      if (i < 6) {
        _modules[i][8] = mod;
      } else if (i < 8) {
        _modules[i + 1][8] = mod;
      } else {
        _modules[_moduleCount - 15 + i][8] = mod;
      }
    }
    for (let i = 0; i < 15; i += 1) {
      const mod = !test && (bits >> i & 1) == 1;
      if (i < 8) {
        _modules[8][_moduleCount - i - 1] = mod;
      } else if (i < 9) {
        _modules[8][15 - i - 1 + 1] = mod;
      } else {
        _modules[8][15 - i - 1] = mod;
      }
    }
    _modules[_moduleCount - 8][8] = !test;
  };
  const mapData = function(data, maskPattern) {
    let inc = -1;
    let row = _moduleCount - 1;
    let bitIndex = 7;
    let byteIndex = 0;
    const maskFunc = QRUtil.getMaskFunction(maskPattern);
    for (let col = _moduleCount - 1; col > 0; col -= 2) {
      if (col == 6) col -= 1;
      while (true) {
        for (let c = 0; c < 2; c += 1) {
          if (_modules[row][col - c] == null) {
            let dark = false;
            if (byteIndex < data.length) {
              dark = (data[byteIndex] >>> bitIndex & 1) == 1;
            }
            const mask = maskFunc(row, col - c);
            if (mask) {
              dark = !dark;
            }
            _modules[row][col - c] = dark;
            bitIndex -= 1;
            if (bitIndex == -1) {
              byteIndex += 1;
              bitIndex = 7;
            }
          }
        }
        row += inc;
        if (row < 0 || _moduleCount <= row) {
          row -= inc;
          inc = -inc;
          break;
        }
      }
    }
  };
  const createBytes = function(buffer, rsBlocks) {
    let offset = 0;
    let maxDcCount = 0;
    let maxEcCount = 0;
    const dcdata = new Array(rsBlocks.length);
    const ecdata = new Array(rsBlocks.length);
    for (let r = 0; r < rsBlocks.length; r += 1) {
      const dcCount = rsBlocks[r].dataCount;
      const ecCount = rsBlocks[r].totalCount - dcCount;
      maxDcCount = Math.max(maxDcCount, dcCount);
      maxEcCount = Math.max(maxEcCount, ecCount);
      dcdata[r] = new Array(dcCount);
      for (let i = 0; i < dcdata[r].length; i += 1) {
        dcdata[r][i] = 255 & buffer.getBuffer()[i + offset];
      }
      offset += dcCount;
      const rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
      const rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);
      const modPoly = rawPoly.mod(rsPoly);
      ecdata[r] = new Array(rsPoly.getLength() - 1);
      for (let i = 0; i < ecdata[r].length; i += 1) {
        const modIndex = i + modPoly.getLength() - ecdata[r].length;
        ecdata[r][i] = modIndex >= 0 ? modPoly.getAt(modIndex) : 0;
      }
    }
    let totalCodeCount = 0;
    for (let i = 0; i < rsBlocks.length; i += 1) {
      totalCodeCount += rsBlocks[i].totalCount;
    }
    const data = new Array(totalCodeCount);
    let index = 0;
    for (let i = 0; i < maxDcCount; i += 1) {
      for (let r = 0; r < rsBlocks.length; r += 1) {
        if (i < dcdata[r].length) {
          data[index] = dcdata[r][i];
          index += 1;
        }
      }
    }
    for (let i = 0; i < maxEcCount; i += 1) {
      for (let r = 0; r < rsBlocks.length; r += 1) {
        if (i < ecdata[r].length) {
          data[index] = ecdata[r][i];
          index += 1;
        }
      }
    }
    return data;
  };
  const createData = function(typeNumber2, errorCorrectionLevel2, dataList) {
    const rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, errorCorrectionLevel2);
    const buffer = qrBitBuffer();
    for (let i = 0; i < dataList.length; i += 1) {
      const data = dataList[i];
      buffer.put(data.getMode(), 4);
      buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
      data.write(buffer);
    }
    let totalDataCount = 0;
    for (let i = 0; i < rsBlocks.length; i += 1) {
      totalDataCount += rsBlocks[i].dataCount;
    }
    if (buffer.getLengthInBits() > totalDataCount * 8) {
      throw "code length overflow. (" + buffer.getLengthInBits() + ">" + totalDataCount * 8 + ")";
    }
    if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
      buffer.put(0, 4);
    }
    while (buffer.getLengthInBits() % 8 != 0) {
      buffer.putBit(false);
    }
    while (true) {
      if (buffer.getLengthInBits() >= totalDataCount * 8) {
        break;
      }
      buffer.put(PAD0, 8);
      if (buffer.getLengthInBits() >= totalDataCount * 8) {
        break;
      }
      buffer.put(PAD1, 8);
    }
    return createBytes(buffer, rsBlocks);
  };
  _this.addData = function(data, mode) {
    mode = mode || "Byte";
    let newData = null;
    switch (mode) {
      case "Numeric":
        newData = qrNumber(data);
        break;
      case "Alphanumeric":
        newData = qrAlphaNum(data);
        break;
      case "Byte":
        newData = qr8BitByte(data);
        break;
      case "Kanji":
        newData = qrKanji(data);
        break;
      default:
        throw "mode:" + mode;
    }
    _dataList.push(newData);
    _dataCache = null;
  };
  _this.isDark = function(row, col) {
    if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
      throw row + "," + col;
    }
    return _modules[row][col];
  };
  _this.getModuleCount = function() {
    return _moduleCount;
  };
  _this.make = function() {
    if (_typeNumber < 1) {
      let typeNumber2 = 1;
      for (; typeNumber2 < 40; typeNumber2++) {
        const rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, _errorCorrectionLevel);
        const buffer = qrBitBuffer();
        for (let i = 0; i < _dataList.length; i++) {
          const data = _dataList[i];
          buffer.put(data.getMode(), 4);
          buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
          data.write(buffer);
        }
        let totalDataCount = 0;
        for (let i = 0; i < rsBlocks.length; i++) {
          totalDataCount += rsBlocks[i].dataCount;
        }
        if (buffer.getLengthInBits() <= totalDataCount * 8) {
          break;
        }
      }
      _typeNumber = typeNumber2;
    }
    makeImpl(false, getBestMaskPattern());
  };
  _this.createTableTag = function(cellSize, margin) {
    cellSize = cellSize || 2;
    margin = typeof margin == "undefined" ? cellSize * 4 : margin;
    let qrHtml = "";
    qrHtml += '<table style="';
    qrHtml += " border-width: 0px; border-style: none;";
    qrHtml += " border-collapse: collapse;";
    qrHtml += " padding: 0px; margin: " + margin + "px;";
    qrHtml += '">';
    qrHtml += "<tbody>";
    for (let r = 0; r < _this.getModuleCount(); r += 1) {
      qrHtml += "<tr>";
      for (let c = 0; c < _this.getModuleCount(); c += 1) {
        qrHtml += '<td style="';
        qrHtml += " border-width: 0px; border-style: none;";
        qrHtml += " border-collapse: collapse;";
        qrHtml += " padding: 0px; margin: 0px;";
        qrHtml += " width: " + cellSize + "px;";
        qrHtml += " height: " + cellSize + "px;";
        qrHtml += " background-color: ";
        qrHtml += _this.isDark(r, c) ? "#000000" : "#ffffff";
        qrHtml += ";";
        qrHtml += '"/>';
      }
      qrHtml += "</tr>";
    }
    qrHtml += "</tbody>";
    qrHtml += "</table>";
    return qrHtml;
  };
  _this.createSvgTag = function(cellSize, margin, alt, title) {
    let opts = {};
    if (typeof arguments[0] == "object") {
      opts = arguments[0];
      cellSize = opts.cellSize;
      margin = opts.margin;
      alt = opts.alt;
      title = opts.title;
    }
    cellSize = cellSize || 2;
    margin = typeof margin == "undefined" ? cellSize * 4 : margin;
    alt = typeof alt === "string" ? { text: alt } : alt || {};
    alt.text = alt.text || null;
    alt.id = alt.text ? alt.id || "qrcode-description" : null;
    title = typeof title === "string" ? { text: title } : title || {};
    title.text = title.text || null;
    title.id = title.text ? title.id || "qrcode-title" : null;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    let c, mc, r, mr, qrSvg = "", rect;
    rect = "l" + cellSize + ",0 0," + cellSize + " -" + cellSize + ",0 0,-" + cellSize + "z ";
    qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
    qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : "";
    qrSvg += ' viewBox="0 0 ' + size + " " + size + '" ';
    qrSvg += ' preserveAspectRatio="xMinYMin meet"';
    qrSvg += title.text || alt.text ? ' role="img" aria-labelledby="' + escapeXml([title.id, alt.id].join(" ").trim()) + '"' : "";
    qrSvg += ">";
    qrSvg += title.text ? '<title id="' + escapeXml(title.id) + '">' + escapeXml(title.text) + "</title>" : "";
    qrSvg += alt.text ? '<description id="' + escapeXml(alt.id) + '">' + escapeXml(alt.text) + "</description>" : "";
    qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
    qrSvg += '<path d="';
    for (r = 0; r < _this.getModuleCount(); r += 1) {
      mr = r * cellSize + margin;
      for (c = 0; c < _this.getModuleCount(); c += 1) {
        if (_this.isDark(r, c)) {
          mc = c * cellSize + margin;
          qrSvg += "M" + mc + "," + mr + rect;
        }
      }
    }
    qrSvg += '" stroke="transparent" fill="black"/>';
    qrSvg += "</svg>";
    return qrSvg;
  };
  _this.createDataURL = function(cellSize, margin) {
    cellSize = cellSize || 2;
    margin = typeof margin == "undefined" ? cellSize * 4 : margin;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    const min = margin;
    const max = size - margin;
    return createDataURL(size, size, function(x, y) {
      if (min <= x && x < max && min <= y && y < max) {
        const c = Math.floor((x - min) / cellSize);
        const r = Math.floor((y - min) / cellSize);
        return _this.isDark(r, c) ? 0 : 1;
      } else {
        return 1;
      }
    });
  };
  _this.createImgTag = function(cellSize, margin, alt) {
    cellSize = cellSize || 2;
    margin = typeof margin == "undefined" ? cellSize * 4 : margin;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    let img = "";
    img += "<img";
    img += ' src="';
    img += _this.createDataURL(cellSize, margin);
    img += '"';
    img += ' width="';
    img += size;
    img += '"';
    img += ' height="';
    img += size;
    img += '"';
    if (alt) {
      img += ' alt="';
      img += escapeXml(alt);
      img += '"';
    }
    img += "/>";
    return img;
  };
  const escapeXml = function(s) {
    let escaped = "";
    for (let i = 0; i < s.length; i += 1) {
      const c = s.charAt(i);
      switch (c) {
        case "<":
          escaped += "&lt;";
          break;
        case ">":
          escaped += "&gt;";
          break;
        case "&":
          escaped += "&amp;";
          break;
        case '"':
          escaped += "&quot;";
          break;
        default:
          escaped += c;
          break;
      }
    }
    return escaped;
  };
  const _createHalfASCII = function(margin) {
    const cellSize = 1;
    margin = typeof margin == "undefined" ? cellSize * 2 : margin;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    const min = margin;
    const max = size - margin;
    let y, x, r1, r2, p;
    const blocks = {
      "\u2588\u2588": "\u2588",
      "\u2588 ": "\u2580",
      " \u2588": "\u2584",
      "  ": " "
    };
    const blocksLastLineNoMargin = {
      "\u2588\u2588": "\u2580",
      "\u2588 ": "\u2580",
      " \u2588": " ",
      "  ": " "
    };
    let ascii = "";
    for (y = 0; y < size; y += 2) {
      r1 = Math.floor((y - min) / cellSize);
      r2 = Math.floor((y + 1 - min) / cellSize);
      for (x = 0; x < size; x += 1) {
        p = "\u2588";
        if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
          p = " ";
        }
        if (min <= x && x < max && min <= y + 1 && y + 1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
          p += " ";
        } else {
          p += "\u2588";
        }
        ascii += margin < 1 && y + 1 >= max ? blocksLastLineNoMargin[p] : blocks[p];
      }
      ascii += "\n";
    }
    if (size % 2 && margin > 0) {
      return ascii.substring(0, ascii.length - size - 1) + Array(size + 1).join("\u2580");
    }
    return ascii.substring(0, ascii.length - 1);
  };
  _this.createASCII = function(cellSize, margin) {
    cellSize = cellSize || 1;
    if (cellSize < 2) {
      return _createHalfASCII(margin);
    }
    cellSize -= 1;
    margin = typeof margin == "undefined" ? cellSize * 2 : margin;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    const min = margin;
    const max = size - margin;
    let y, x, r, p;
    const white = Array(cellSize + 1).join("\u2588\u2588");
    const black = Array(cellSize + 1).join("  ");
    let ascii = "";
    let line = "";
    for (y = 0; y < size; y += 1) {
      r = Math.floor((y - min) / cellSize);
      line = "";
      for (x = 0; x < size; x += 1) {
        p = 1;
        if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
          p = 0;
        }
        line += p ? white : black;
      }
      for (r = 0; r < cellSize; r += 1) {
        ascii += line + "\n";
      }
    }
    return ascii.substring(0, ascii.length - 1);
  };
  _this.renderTo2dContext = function(context, cellSize) {
    cellSize = cellSize || 2;
    const length = _this.getModuleCount();
    for (let row = 0; row < length; row++) {
      for (let col = 0; col < length; col++) {
        context.fillStyle = _this.isDark(row, col) ? "black" : "white";
        context.fillRect(col * cellSize, row * cellSize, cellSize, cellSize);
      }
    }
  };
  return _this;
};
qrcode.stringToBytes = function(s) {
  const bytes = [];
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    bytes.push(c & 255);
  }
  return bytes;
};
qrcode.createStringToBytes = function(unicodeData, numChars) {
  const unicodeMap = (function() {
    const bin = base64DecodeInputStream(unicodeData);
    const read = function() {
      const b = bin.read();
      if (b == -1) throw "eof";
      return b;
    };
    let count = 0;
    const unicodeMap2 = {};
    while (true) {
      const b0 = bin.read();
      if (b0 == -1) break;
      const b1 = read();
      const b2 = read();
      const b3 = read();
      const k = String.fromCharCode(b0 << 8 | b1);
      const v = b2 << 8 | b3;
      unicodeMap2[k] = v;
      count += 1;
    }
    if (count != numChars) {
      throw count + " != " + numChars;
    }
    return unicodeMap2;
  })();
  const unknownChar = "?".charCodeAt(0);
  return function(s) {
    const bytes = [];
    for (let i = 0; i < s.length; i += 1) {
      const c = s.charCodeAt(i);
      if (c < 128) {
        bytes.push(c);
      } else {
        const b = unicodeMap[s.charAt(i)];
        if (typeof b == "number") {
          if ((b & 255) == b) {
            bytes.push(b);
          } else {
            bytes.push(b >>> 8);
            bytes.push(b & 255);
          }
        } else {
          bytes.push(unknownChar);
        }
      }
    }
    return bytes;
  };
};
var QRMode = {
  MODE_NUMBER: 1 << 0,
  MODE_ALPHA_NUM: 1 << 1,
  MODE_8BIT_BYTE: 1 << 2,
  MODE_KANJI: 1 << 3
};
var QRErrorCorrectionLevel = {
  L: 1,
  M: 0,
  Q: 3,
  H: 2
};
var QRMaskPattern = {
  PATTERN000: 0,
  PATTERN001: 1,
  PATTERN010: 2,
  PATTERN011: 3,
  PATTERN100: 4,
  PATTERN101: 5,
  PATTERN110: 6,
  PATTERN111: 7
};
var QRUtil = (function() {
  const PATTERN_POSITION_TABLE = [
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
    [6, 30, 54],
    [6, 32, 58],
    [6, 34, 62],
    [6, 26, 46, 66],
    [6, 26, 48, 70],
    [6, 26, 50, 74],
    [6, 30, 54, 78],
    [6, 30, 56, 82],
    [6, 30, 58, 86],
    [6, 34, 62, 90],
    [6, 28, 50, 72, 94],
    [6, 26, 50, 74, 98],
    [6, 30, 54, 78, 102],
    [6, 28, 54, 80, 106],
    [6, 32, 58, 84, 110],
    [6, 30, 58, 86, 114],
    [6, 34, 62, 90, 118],
    [6, 26, 50, 74, 98, 122],
    [6, 30, 54, 78, 102, 126],
    [6, 26, 52, 78, 104, 130],
    [6, 30, 56, 82, 108, 134],
    [6, 34, 60, 86, 112, 138],
    [6, 30, 58, 86, 114, 142],
    [6, 34, 62, 90, 118, 146],
    [6, 30, 54, 78, 102, 126, 150],
    [6, 24, 50, 76, 102, 128, 154],
    [6, 28, 54, 80, 106, 132, 158],
    [6, 32, 58, 84, 110, 136, 162],
    [6, 26, 54, 82, 110, 138, 166],
    [6, 30, 58, 86, 114, 142, 170]
  ];
  const G15 = 1 << 10 | 1 << 8 | 1 << 5 | 1 << 4 | 1 << 2 | 1 << 1 | 1 << 0;
  const G18 = 1 << 12 | 1 << 11 | 1 << 10 | 1 << 9 | 1 << 8 | 1 << 5 | 1 << 2 | 1 << 0;
  const G15_MASK = 1 << 14 | 1 << 12 | 1 << 10 | 1 << 4 | 1 << 1;
  const _this = {};
  const getBCHDigit = function(data) {
    let digit = 0;
    while (data != 0) {
      digit += 1;
      data >>>= 1;
    }
    return digit;
  };
  _this.getBCHTypeInfo = function(data) {
    let d = data << 10;
    while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
      d ^= G15 << getBCHDigit(d) - getBCHDigit(G15);
    }
    return (data << 10 | d) ^ G15_MASK;
  };
  _this.getBCHTypeNumber = function(data) {
    let d = data << 12;
    while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
      d ^= G18 << getBCHDigit(d) - getBCHDigit(G18);
    }
    return data << 12 | d;
  };
  _this.getPatternPosition = function(typeNumber) {
    return PATTERN_POSITION_TABLE[typeNumber - 1];
  };
  _this.getMaskFunction = function(maskPattern) {
    switch (maskPattern) {
      case QRMaskPattern.PATTERN000:
        return function(i, j) {
          return (i + j) % 2 == 0;
        };
      case QRMaskPattern.PATTERN001:
        return function(i, j) {
          return i % 2 == 0;
        };
      case QRMaskPattern.PATTERN010:
        return function(i, j) {
          return j % 3 == 0;
        };
      case QRMaskPattern.PATTERN011:
        return function(i, j) {
          return (i + j) % 3 == 0;
        };
      case QRMaskPattern.PATTERN100:
        return function(i, j) {
          return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 == 0;
        };
      case QRMaskPattern.PATTERN101:
        return function(i, j) {
          return i * j % 2 + i * j % 3 == 0;
        };
      case QRMaskPattern.PATTERN110:
        return function(i, j) {
          return (i * j % 2 + i * j % 3) % 2 == 0;
        };
      case QRMaskPattern.PATTERN111:
        return function(i, j) {
          return (i * j % 3 + (i + j) % 2) % 2 == 0;
        };
      default:
        throw "bad maskPattern:" + maskPattern;
    }
  };
  _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
    let a = qrPolynomial([1], 0);
    for (let i = 0; i < errorCorrectLength; i += 1) {
      a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0));
    }
    return a;
  };
  _this.getLengthInBits = function(mode, type) {
    if (1 <= type && type < 10) {
      switch (mode) {
        case QRMode.MODE_NUMBER:
          return 10;
        case QRMode.MODE_ALPHA_NUM:
          return 9;
        case QRMode.MODE_8BIT_BYTE:
          return 8;
        case QRMode.MODE_KANJI:
          return 8;
        default:
          throw "mode:" + mode;
      }
    } else if (type < 27) {
      switch (mode) {
        case QRMode.MODE_NUMBER:
          return 12;
        case QRMode.MODE_ALPHA_NUM:
          return 11;
        case QRMode.MODE_8BIT_BYTE:
          return 16;
        case QRMode.MODE_KANJI:
          return 10;
        default:
          throw "mode:" + mode;
      }
    } else if (type < 41) {
      switch (mode) {
        case QRMode.MODE_NUMBER:
          return 14;
        case QRMode.MODE_ALPHA_NUM:
          return 13;
        case QRMode.MODE_8BIT_BYTE:
          return 16;
        case QRMode.MODE_KANJI:
          return 12;
        default:
          throw "mode:" + mode;
      }
    } else {
      throw "type:" + type;
    }
  };
  _this.getLostPoint = function(qrcode2) {
    const moduleCount = qrcode2.getModuleCount();
    let lostPoint = 0;
    for (let row = 0; row < moduleCount; row += 1) {
      for (let col = 0; col < moduleCount; col += 1) {
        let sameCount = 0;
        const dark = qrcode2.isDark(row, col);
        for (let r = -1; r <= 1; r += 1) {
          if (row + r < 0 || moduleCount <= row + r) {
            continue;
          }
          for (let c = -1; c <= 1; c += 1) {
            if (col + c < 0 || moduleCount <= col + c) {
              continue;
            }
            if (r == 0 && c == 0) {
              continue;
            }
            if (dark == qrcode2.isDark(row + r, col + c)) {
              sameCount += 1;
            }
          }
        }
        if (sameCount > 5) {
          lostPoint += 3 + sameCount - 5;
        }
      }
    }
    ;
    for (let row = 0; row < moduleCount - 1; row += 1) {
      for (let col = 0; col < moduleCount - 1; col += 1) {
        let count = 0;
        if (qrcode2.isDark(row, col)) count += 1;
        if (qrcode2.isDark(row + 1, col)) count += 1;
        if (qrcode2.isDark(row, col + 1)) count += 1;
        if (qrcode2.isDark(row + 1, col + 1)) count += 1;
        if (count == 0 || count == 4) {
          lostPoint += 3;
        }
      }
    }
    for (let row = 0; row < moduleCount; row += 1) {
      for (let col = 0; col < moduleCount - 6; col += 1) {
        if (qrcode2.isDark(row, col) && !qrcode2.isDark(row, col + 1) && qrcode2.isDark(row, col + 2) && qrcode2.isDark(row, col + 3) && qrcode2.isDark(row, col + 4) && !qrcode2.isDark(row, col + 5) && qrcode2.isDark(row, col + 6)) {
          lostPoint += 40;
        }
      }
    }
    for (let col = 0; col < moduleCount; col += 1) {
      for (let row = 0; row < moduleCount - 6; row += 1) {
        if (qrcode2.isDark(row, col) && !qrcode2.isDark(row + 1, col) && qrcode2.isDark(row + 2, col) && qrcode2.isDark(row + 3, col) && qrcode2.isDark(row + 4, col) && !qrcode2.isDark(row + 5, col) && qrcode2.isDark(row + 6, col)) {
          lostPoint += 40;
        }
      }
    }
    let darkCount = 0;
    for (let col = 0; col < moduleCount; col += 1) {
      for (let row = 0; row < moduleCount; row += 1) {
        if (qrcode2.isDark(row, col)) {
          darkCount += 1;
        }
      }
    }
    const ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
    lostPoint += ratio * 10;
    return lostPoint;
  };
  return _this;
})();
var QRMath = (function() {
  const EXP_TABLE = new Array(256);
  const LOG_TABLE = new Array(256);
  for (let i = 0; i < 8; i += 1) {
    EXP_TABLE[i] = 1 << i;
  }
  for (let i = 8; i < 256; i += 1) {
    EXP_TABLE[i] = EXP_TABLE[i - 4] ^ EXP_TABLE[i - 5] ^ EXP_TABLE[i - 6] ^ EXP_TABLE[i - 8];
  }
  for (let i = 0; i < 255; i += 1) {
    LOG_TABLE[EXP_TABLE[i]] = i;
  }
  const _this = {};
  _this.glog = function(n2) {
    if (n2 < 1) {
      throw "glog(" + n2 + ")";
    }
    return LOG_TABLE[n2];
  };
  _this.gexp = function(n2) {
    while (n2 < 0) {
      n2 += 255;
    }
    while (n2 >= 256) {
      n2 -= 255;
    }
    return EXP_TABLE[n2];
  };
  return _this;
})();
var qrPolynomial = function(num, shift) {
  if (typeof num.length == "undefined") {
    throw num.length + "/" + shift;
  }
  const _num = (function() {
    let offset = 0;
    while (offset < num.length && num[offset] == 0) {
      offset += 1;
    }
    const _num2 = new Array(num.length - offset + shift);
    for (let i = 0; i < num.length - offset; i += 1) {
      _num2[i] = num[i + offset];
    }
    return _num2;
  })();
  const _this = {};
  _this.getAt = function(index) {
    return _num[index];
  };
  _this.getLength = function() {
    return _num.length;
  };
  _this.multiply = function(e) {
    const num2 = new Array(_this.getLength() + e.getLength() - 1);
    for (let i = 0; i < _this.getLength(); i += 1) {
      for (let j = 0; j < e.getLength(); j += 1) {
        num2[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i)) + QRMath.glog(e.getAt(j)));
      }
    }
    return qrPolynomial(num2, 0);
  };
  _this.mod = function(e) {
    if (_this.getLength() - e.getLength() < 0) {
      return _this;
    }
    const ratio = QRMath.glog(_this.getAt(0)) - QRMath.glog(e.getAt(0));
    const num2 = new Array(_this.getLength());
    for (let i = 0; i < _this.getLength(); i += 1) {
      num2[i] = _this.getAt(i);
    }
    for (let i = 0; i < e.getLength(); i += 1) {
      num2[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i)) + ratio);
    }
    return qrPolynomial(num2, 0).mod(e);
  };
  return _this;
};
var QRRSBlock = (function() {
  const RS_BLOCK_TABLE = [
    // L
    // M
    // Q
    // H
    // 1
    [1, 26, 19],
    [1, 26, 16],
    [1, 26, 13],
    [1, 26, 9],
    // 2
    [1, 44, 34],
    [1, 44, 28],
    [1, 44, 22],
    [1, 44, 16],
    // 3
    [1, 70, 55],
    [1, 70, 44],
    [2, 35, 17],
    [2, 35, 13],
    // 4
    [1, 100, 80],
    [2, 50, 32],
    [2, 50, 24],
    [4, 25, 9],
    // 5
    [1, 134, 108],
    [2, 67, 43],
    [2, 33, 15, 2, 34, 16],
    [2, 33, 11, 2, 34, 12],
    // 6
    [2, 86, 68],
    [4, 43, 27],
    [4, 43, 19],
    [4, 43, 15],
    // 7
    [2, 98, 78],
    [4, 49, 31],
    [2, 32, 14, 4, 33, 15],
    [4, 39, 13, 1, 40, 14],
    // 8
    [2, 121, 97],
    [2, 60, 38, 2, 61, 39],
    [4, 40, 18, 2, 41, 19],
    [4, 40, 14, 2, 41, 15],
    // 9
    [2, 146, 116],
    [3, 58, 36, 2, 59, 37],
    [4, 36, 16, 4, 37, 17],
    [4, 36, 12, 4, 37, 13],
    // 10
    [2, 86, 68, 2, 87, 69],
    [4, 69, 43, 1, 70, 44],
    [6, 43, 19, 2, 44, 20],
    [6, 43, 15, 2, 44, 16],
    // 11
    [4, 101, 81],
    [1, 80, 50, 4, 81, 51],
    [4, 50, 22, 4, 51, 23],
    [3, 36, 12, 8, 37, 13],
    // 12
    [2, 116, 92, 2, 117, 93],
    [6, 58, 36, 2, 59, 37],
    [4, 46, 20, 6, 47, 21],
    [7, 42, 14, 4, 43, 15],
    // 13
    [4, 133, 107],
    [8, 59, 37, 1, 60, 38],
    [8, 44, 20, 4, 45, 21],
    [12, 33, 11, 4, 34, 12],
    // 14
    [3, 145, 115, 1, 146, 116],
    [4, 64, 40, 5, 65, 41],
    [11, 36, 16, 5, 37, 17],
    [11, 36, 12, 5, 37, 13],
    // 15
    [5, 109, 87, 1, 110, 88],
    [5, 65, 41, 5, 66, 42],
    [5, 54, 24, 7, 55, 25],
    [11, 36, 12, 7, 37, 13],
    // 16
    [5, 122, 98, 1, 123, 99],
    [7, 73, 45, 3, 74, 46],
    [15, 43, 19, 2, 44, 20],
    [3, 45, 15, 13, 46, 16],
    // 17
    [1, 135, 107, 5, 136, 108],
    [10, 74, 46, 1, 75, 47],
    [1, 50, 22, 15, 51, 23],
    [2, 42, 14, 17, 43, 15],
    // 18
    [5, 150, 120, 1, 151, 121],
    [9, 69, 43, 4, 70, 44],
    [17, 50, 22, 1, 51, 23],
    [2, 42, 14, 19, 43, 15],
    // 19
    [3, 141, 113, 4, 142, 114],
    [3, 70, 44, 11, 71, 45],
    [17, 47, 21, 4, 48, 22],
    [9, 39, 13, 16, 40, 14],
    // 20
    [3, 135, 107, 5, 136, 108],
    [3, 67, 41, 13, 68, 42],
    [15, 54, 24, 5, 55, 25],
    [15, 43, 15, 10, 44, 16],
    // 21
    [4, 144, 116, 4, 145, 117],
    [17, 68, 42],
    [17, 50, 22, 6, 51, 23],
    [19, 46, 16, 6, 47, 17],
    // 22
    [2, 139, 111, 7, 140, 112],
    [17, 74, 46],
    [7, 54, 24, 16, 55, 25],
    [34, 37, 13],
    // 23
    [4, 151, 121, 5, 152, 122],
    [4, 75, 47, 14, 76, 48],
    [11, 54, 24, 14, 55, 25],
    [16, 45, 15, 14, 46, 16],
    // 24
    [6, 147, 117, 4, 148, 118],
    [6, 73, 45, 14, 74, 46],
    [11, 54, 24, 16, 55, 25],
    [30, 46, 16, 2, 47, 17],
    // 25
    [8, 132, 106, 4, 133, 107],
    [8, 75, 47, 13, 76, 48],
    [7, 54, 24, 22, 55, 25],
    [22, 45, 15, 13, 46, 16],
    // 26
    [10, 142, 114, 2, 143, 115],
    [19, 74, 46, 4, 75, 47],
    [28, 50, 22, 6, 51, 23],
    [33, 46, 16, 4, 47, 17],
    // 27
    [8, 152, 122, 4, 153, 123],
    [22, 73, 45, 3, 74, 46],
    [8, 53, 23, 26, 54, 24],
    [12, 45, 15, 28, 46, 16],
    // 28
    [3, 147, 117, 10, 148, 118],
    [3, 73, 45, 23, 74, 46],
    [4, 54, 24, 31, 55, 25],
    [11, 45, 15, 31, 46, 16],
    // 29
    [7, 146, 116, 7, 147, 117],
    [21, 73, 45, 7, 74, 46],
    [1, 53, 23, 37, 54, 24],
    [19, 45, 15, 26, 46, 16],
    // 30
    [5, 145, 115, 10, 146, 116],
    [19, 75, 47, 10, 76, 48],
    [15, 54, 24, 25, 55, 25],
    [23, 45, 15, 25, 46, 16],
    // 31
    [13, 145, 115, 3, 146, 116],
    [2, 74, 46, 29, 75, 47],
    [42, 54, 24, 1, 55, 25],
    [23, 45, 15, 28, 46, 16],
    // 32
    [17, 145, 115],
    [10, 74, 46, 23, 75, 47],
    [10, 54, 24, 35, 55, 25],
    [19, 45, 15, 35, 46, 16],
    // 33
    [17, 145, 115, 1, 146, 116],
    [14, 74, 46, 21, 75, 47],
    [29, 54, 24, 19, 55, 25],
    [11, 45, 15, 46, 46, 16],
    // 34
    [13, 145, 115, 6, 146, 116],
    [14, 74, 46, 23, 75, 47],
    [44, 54, 24, 7, 55, 25],
    [59, 46, 16, 1, 47, 17],
    // 35
    [12, 151, 121, 7, 152, 122],
    [12, 75, 47, 26, 76, 48],
    [39, 54, 24, 14, 55, 25],
    [22, 45, 15, 41, 46, 16],
    // 36
    [6, 151, 121, 14, 152, 122],
    [6, 75, 47, 34, 76, 48],
    [46, 54, 24, 10, 55, 25],
    [2, 45, 15, 64, 46, 16],
    // 37
    [17, 152, 122, 4, 153, 123],
    [29, 74, 46, 14, 75, 47],
    [49, 54, 24, 10, 55, 25],
    [24, 45, 15, 46, 46, 16],
    // 38
    [4, 152, 122, 18, 153, 123],
    [13, 74, 46, 32, 75, 47],
    [48, 54, 24, 14, 55, 25],
    [42, 45, 15, 32, 46, 16],
    // 39
    [20, 147, 117, 4, 148, 118],
    [40, 75, 47, 7, 76, 48],
    [43, 54, 24, 22, 55, 25],
    [10, 45, 15, 67, 46, 16],
    // 40
    [19, 148, 118, 6, 149, 119],
    [18, 75, 47, 31, 76, 48],
    [34, 54, 24, 34, 55, 25],
    [20, 45, 15, 61, 46, 16]
  ];
  const qrRSBlock = function(totalCount, dataCount) {
    const _this2 = {};
    _this2.totalCount = totalCount;
    _this2.dataCount = dataCount;
    return _this2;
  };
  const _this = {};
  const getRsBlockTable = function(typeNumber, errorCorrectionLevel) {
    switch (errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L:
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M:
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q:
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H:
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default:
        return void 0;
    }
  };
  _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {
    const rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);
    if (typeof rsBlock == "undefined") {
      throw "bad rs block @ typeNumber:" + typeNumber + "/errorCorrectionLevel:" + errorCorrectionLevel;
    }
    const length = rsBlock.length / 3;
    const list = [];
    for (let i = 0; i < length; i += 1) {
      const count = rsBlock[i * 3 + 0];
      const totalCount = rsBlock[i * 3 + 1];
      const dataCount = rsBlock[i * 3 + 2];
      for (let j = 0; j < count; j += 1) {
        list.push(qrRSBlock(totalCount, dataCount));
      }
    }
    return list;
  };
  return _this;
})();
var qrBitBuffer = function() {
  const _buffer = [];
  let _length = 0;
  const _this = {};
  _this.getBuffer = function() {
    return _buffer;
  };
  _this.getAt = function(index) {
    const bufIndex = Math.floor(index / 8);
    return (_buffer[bufIndex] >>> 7 - index % 8 & 1) == 1;
  };
  _this.put = function(num, length) {
    for (let i = 0; i < length; i += 1) {
      _this.putBit((num >>> length - i - 1 & 1) == 1);
    }
  };
  _this.getLengthInBits = function() {
    return _length;
  };
  _this.putBit = function(bit) {
    const bufIndex = Math.floor(_length / 8);
    if (_buffer.length <= bufIndex) {
      _buffer.push(0);
    }
    if (bit) {
      _buffer[bufIndex] |= 128 >>> _length % 8;
    }
    _length += 1;
  };
  return _this;
};
var qrNumber = function(data) {
  const _mode = QRMode.MODE_NUMBER;
  const _data = data;
  const _this = {};
  _this.getMode = function() {
    return _mode;
  };
  _this.getLength = function(buffer) {
    return _data.length;
  };
  _this.write = function(buffer) {
    const data2 = _data;
    let i = 0;
    while (i + 2 < data2.length) {
      buffer.put(strToNum(data2.substring(i, i + 3)), 10);
      i += 3;
    }
    if (i < data2.length) {
      if (data2.length - i == 1) {
        buffer.put(strToNum(data2.substring(i, i + 1)), 4);
      } else if (data2.length - i == 2) {
        buffer.put(strToNum(data2.substring(i, i + 2)), 7);
      }
    }
  };
  const strToNum = function(s) {
    let num = 0;
    for (let i = 0; i < s.length; i += 1) {
      num = num * 10 + chatToNum(s.charAt(i));
    }
    return num;
  };
  const chatToNum = function(c) {
    if ("0" <= c && c <= "9") {
      return c.charCodeAt(0) - "0".charCodeAt(0);
    }
    throw "illegal char :" + c;
  };
  return _this;
};
var qrAlphaNum = function(data) {
  const _mode = QRMode.MODE_ALPHA_NUM;
  const _data = data;
  const _this = {};
  _this.getMode = function() {
    return _mode;
  };
  _this.getLength = function(buffer) {
    return _data.length;
  };
  _this.write = function(buffer) {
    const s = _data;
    let i = 0;
    while (i + 1 < s.length) {
      buffer.put(
        getCode(s.charAt(i)) * 45 + getCode(s.charAt(i + 1)),
        11
      );
      i += 2;
    }
    if (i < s.length) {
      buffer.put(getCode(s.charAt(i)), 6);
    }
  };
  const getCode = function(c) {
    if ("0" <= c && c <= "9") {
      return c.charCodeAt(0) - "0".charCodeAt(0);
    } else if ("A" <= c && c <= "Z") {
      return c.charCodeAt(0) - "A".charCodeAt(0) + 10;
    } else {
      switch (c) {
        case " ":
          return 36;
        case "$":
          return 37;
        case "%":
          return 38;
        case "*":
          return 39;
        case "+":
          return 40;
        case "-":
          return 41;
        case ".":
          return 42;
        case "/":
          return 43;
        case ":":
          return 44;
        default:
          throw "illegal char :" + c;
      }
    }
  };
  return _this;
};
var qr8BitByte = function(data) {
  const _mode = QRMode.MODE_8BIT_BYTE;
  const _data = data;
  const _bytes = qrcode.stringToBytes(data);
  const _this = {};
  _this.getMode = function() {
    return _mode;
  };
  _this.getLength = function(buffer) {
    return _bytes.length;
  };
  _this.write = function(buffer) {
    for (let i = 0; i < _bytes.length; i += 1) {
      buffer.put(_bytes[i], 8);
    }
  };
  return _this;
};
var qrKanji = function(data) {
  const _mode = QRMode.MODE_KANJI;
  const _data = data;
  const stringToBytes2 = qrcode.stringToBytes;
  !(function(c, code) {
    const test = stringToBytes2(c);
    if (test.length != 2 || (test[0] << 8 | test[1]) != code) {
      throw "sjis not supported.";
    }
  })("\u53CB", 38726);
  const _bytes = stringToBytes2(data);
  const _this = {};
  _this.getMode = function() {
    return _mode;
  };
  _this.getLength = function(buffer) {
    return ~~(_bytes.length / 2);
  };
  _this.write = function(buffer) {
    const data2 = _bytes;
    let i = 0;
    while (i + 1 < data2.length) {
      let c = (255 & data2[i]) << 8 | 255 & data2[i + 1];
      if (33088 <= c && c <= 40956) {
        c -= 33088;
      } else if (57408 <= c && c <= 60351) {
        c -= 49472;
      } else {
        throw "illegal char at " + (i + 1) + "/" + c;
      }
      c = (c >>> 8 & 255) * 192 + (c & 255);
      buffer.put(c, 13);
      i += 2;
    }
    if (i < data2.length) {
      throw "illegal char at " + (i + 1);
    }
  };
  return _this;
};
var byteArrayOutputStream = function() {
  const _bytes = [];
  const _this = {};
  _this.writeByte = function(b) {
    _bytes.push(b & 255);
  };
  _this.writeShort = function(i) {
    _this.writeByte(i);
    _this.writeByte(i >>> 8);
  };
  _this.writeBytes = function(b, off, len2) {
    off = off || 0;
    len2 = len2 || b.length;
    for (let i = 0; i < len2; i += 1) {
      _this.writeByte(b[i + off]);
    }
  };
  _this.writeString = function(s) {
    for (let i = 0; i < s.length; i += 1) {
      _this.writeByte(s.charCodeAt(i));
    }
  };
  _this.toByteArray = function() {
    return _bytes;
  };
  _this.toString = function() {
    let s = "";
    s += "[";
    for (let i = 0; i < _bytes.length; i += 1) {
      if (i > 0) {
        s += ",";
      }
      s += _bytes[i];
    }
    s += "]";
    return s;
  };
  return _this;
};
var base64EncodeOutputStream = function() {
  let _buffer = 0;
  let _buflen = 0;
  let _length = 0;
  let _base64 = "";
  const _this = {};
  const writeEncoded = function(b) {
    _base64 += String.fromCharCode(encode2(b & 63));
  };
  const encode2 = function(n2) {
    if (n2 < 0) {
      throw "n:" + n2;
    } else if (n2 < 26) {
      return 65 + n2;
    } else if (n2 < 52) {
      return 97 + (n2 - 26);
    } else if (n2 < 62) {
      return 48 + (n2 - 52);
    } else if (n2 == 62) {
      return 43;
    } else if (n2 == 63) {
      return 47;
    } else {
      throw "n:" + n2;
    }
  };
  _this.writeByte = function(n2) {
    _buffer = _buffer << 8 | n2 & 255;
    _buflen += 8;
    _length += 1;
    while (_buflen >= 6) {
      writeEncoded(_buffer >>> _buflen - 6);
      _buflen -= 6;
    }
  };
  _this.flush = function() {
    if (_buflen > 0) {
      writeEncoded(_buffer << 6 - _buflen);
      _buffer = 0;
      _buflen = 0;
    }
    if (_length % 3 != 0) {
      const padlen = 3 - _length % 3;
      for (let i = 0; i < padlen; i += 1) {
        _base64 += "=";
      }
    }
  };
  _this.toString = function() {
    return _base64;
  };
  return _this;
};
var base64DecodeInputStream = function(str) {
  const _str = str;
  let _pos = 0;
  let _buffer = 0;
  let _buflen = 0;
  const _this = {};
  _this.read = function() {
    while (_buflen < 8) {
      if (_pos >= _str.length) {
        if (_buflen == 0) {
          return -1;
        }
        throw "unexpected end of file./" + _buflen;
      }
      const c = _str.charAt(_pos);
      _pos += 1;
      if (c == "=") {
        _buflen = 0;
        return -1;
      } else if (c.match(/^\s$/)) {
        continue;
      }
      _buffer = _buffer << 6 | decode(c.charCodeAt(0));
      _buflen += 6;
    }
    const n2 = _buffer >>> _buflen - 8 & 255;
    _buflen -= 8;
    return n2;
  };
  const decode = function(c) {
    if (65 <= c && c <= 90) {
      return c - 65;
    } else if (97 <= c && c <= 122) {
      return c - 97 + 26;
    } else if (48 <= c && c <= 57) {
      return c - 48 + 52;
    } else if (c == 43) {
      return 62;
    } else if (c == 47) {
      return 63;
    } else {
      throw "c:" + c;
    }
  };
  return _this;
};
var gifImage = function(width, height) {
  const _width = width;
  const _height = height;
  const _data = new Array(width * height);
  const _this = {};
  _this.setPixel = function(x, y, pixel) {
    _data[y * _width + x] = pixel;
  };
  _this.write = function(out) {
    out.writeString("GIF87a");
    out.writeShort(_width);
    out.writeShort(_height);
    out.writeByte(128);
    out.writeByte(0);
    out.writeByte(0);
    out.writeByte(0);
    out.writeByte(0);
    out.writeByte(0);
    out.writeByte(255);
    out.writeByte(255);
    out.writeByte(255);
    out.writeString(",");
    out.writeShort(0);
    out.writeShort(0);
    out.writeShort(_width);
    out.writeShort(_height);
    out.writeByte(0);
    const lzwMinCodeSize = 2;
    const raster = getLZWRaster(lzwMinCodeSize);
    out.writeByte(lzwMinCodeSize);
    let offset = 0;
    while (raster.length - offset > 255) {
      out.writeByte(255);
      out.writeBytes(raster, offset, 255);
      offset += 255;
    }
    out.writeByte(raster.length - offset);
    out.writeBytes(raster, offset, raster.length - offset);
    out.writeByte(0);
    out.writeString(";");
  };
  const bitOutputStream = function(out) {
    const _out = out;
    let _bitLength = 0;
    let _bitBuffer = 0;
    const _this2 = {};
    _this2.write = function(data, length) {
      if (data >>> length != 0) {
        throw "length over";
      }
      while (_bitLength + length >= 8) {
        _out.writeByte(255 & (data << _bitLength | _bitBuffer));
        length -= 8 - _bitLength;
        data >>>= 8 - _bitLength;
        _bitBuffer = 0;
        _bitLength = 0;
      }
      _bitBuffer = data << _bitLength | _bitBuffer;
      _bitLength = _bitLength + length;
    };
    _this2.flush = function() {
      if (_bitLength > 0) {
        _out.writeByte(_bitBuffer);
      }
    };
    return _this2;
  };
  const getLZWRaster = function(lzwMinCodeSize) {
    const clearCode = 1 << lzwMinCodeSize;
    const endCode = (1 << lzwMinCodeSize) + 1;
    let bitLength = lzwMinCodeSize + 1;
    const table = lzwTable();
    for (let i = 0; i < clearCode; i += 1) {
      table.add(String.fromCharCode(i));
    }
    table.add(String.fromCharCode(clearCode));
    table.add(String.fromCharCode(endCode));
    const byteOut = byteArrayOutputStream();
    const bitOut = bitOutputStream(byteOut);
    bitOut.write(clearCode, bitLength);
    let dataIndex = 0;
    let s = String.fromCharCode(_data[dataIndex]);
    dataIndex += 1;
    while (dataIndex < _data.length) {
      const c = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;
      if (table.contains(s + c)) {
        s = s + c;
      } else {
        bitOut.write(table.indexOf(s), bitLength);
        if (table.size() < 4095) {
          if (table.size() == 1 << bitLength) {
            bitLength += 1;
          }
          table.add(s + c);
        }
        s = c;
      }
    }
    bitOut.write(table.indexOf(s), bitLength);
    bitOut.write(endCode, bitLength);
    bitOut.flush();
    return byteOut.toByteArray();
  };
  const lzwTable = function() {
    const _map = {};
    let _size = 0;
    const _this2 = {};
    _this2.add = function(key) {
      if (_this2.contains(key)) {
        throw "dup key:" + key;
      }
      _map[key] = _size;
      _size += 1;
    };
    _this2.size = function() {
      return _size;
    };
    _this2.indexOf = function(key) {
      return _map[key];
    };
    _this2.contains = function(key) {
      return typeof _map[key] != "undefined";
    };
    return _this2;
  };
  return _this;
};
var createDataURL = function(width, height, getPixel) {
  const gif = gifImage(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      gif.setPixel(x, y, getPixel(x, y));
    }
  }
  const b = byteArrayOutputStream();
  gif.write(b);
  const base64 = base64EncodeOutputStream();
  const bytes = b.toByteArray();
  for (let i = 0; i < bytes.length; i += 1) {
    base64.writeByte(bytes[i]);
  }
  base64.flush();
  return "data:image/gif;base64," + base64;
};
var qrcode_default = qrcode;
var stringToBytes = qrcode.stringToBytes;

// packages/server/src/cli/twofa-enroll-core.ts
function qrText(uri) {
  const qr = qrcode_default(0, "M");
  qr.addData(uri);
  qr.make();
  return qr.createASCII(1, 2);
}

// packages/server/src/cli/connect-core.ts
var RETRY2 = /(?:[.;])? ?(?:[Cc]heck the network and |[Ww]ait a minute and )?[Rr]un `orcie connect` again(?: and pick another)?(?=[.;])/g;
var plain = (v) => String(v ?? "").replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]/g, "").replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, "").slice(0, 200);
var WHY = {
  token_invalid: "The sign-in could not be checked, so nothing was linked.",
  token_stale: "That sign-in was too old, so nothing was linked. Run `orcie connect` again.",
  email_unverified: "That email address isn't verified, so nothing was linked.",
  email_unavailable: "Email accounts aren't set up on this Orcie, so nothing was linked. Sign in with Google instead.",
  owner_linked_elsewhere: "This Orcie already belongs to another account, so nothing was linked.",
  request_expired: "The code ran out (10 minutes). Run `orcie connect` again.",
  name_taken: "That name was taken first. Run `orcie connect` again and pick another.",
  google_account_is_member: "That account is already a member here, so it can't become the owner.",
  google_account_disabled: "That account is blocked here, so it can't become the owner.",
  refused: "The cloud refused the request. Run `orcie connect` again."
};
var POLL_MS = 5e3;
var LIFE_MS = 10 * 6e4 + 15e3;
var SETTLE_MS = 2e4;
var SETTLE_STEP_MS = 1e3;
async function firstCall(io) {
  const until = io.now() + SETTLE_MS;
  for (; ; ) {
    let r, err;
    try {
      r = await io.post("/api/2fa/local-status");
    } catch (e) {
      err = e;
    }
    if (r && r.status !== 401) return r;
    if (io.now() >= until) {
      if (r) return r;
      throw err;
    }
    await io.sleep(SETTLE_STEP_MS);
  }
}
async function runConnect(raw, opts = {}) {
  const io = opts.fromSetup ? { ...raw, log: (l) => raw.log(l.replace(RETRY2, "")) } : raw;
  const st = await firstCall(io);
  if (st.status !== 200) {
    io.log(`The server refused (${st.status}). Is it running, and is it the one for this data folder?`);
    return 1;
  }
  let skippedTwoStep = false;
  if (st.json?.enrolled !== true) {
    const yn = (await io.ask("Set up two-step sign-in now? It asks for a code from your phone as well. [y/N] ") ?? "").trim().toLowerCase();
    if (yn === "y" || yn === "yes") {
      if (await io.enroll() !== 0) {
        io.log("\nTwo-step sign-in was not set up. Nothing is linked yet; run `orcie connect` again.");
        return 1;
      }
      io.log("");
    } else {
      skippedTwoStep = true;
      io.log("Skipped: the cloud address will sign you in with your account alone. Passwords and admin actions (export, host agents, relaxed mode) need two-step sign-in. Turn two-step on later in Settings or with `sudo orcie 2fa enroll`.\n");
    }
  }
  let name2 = opts.name;
  let started;
  for (let tries = 0; tries < 3 && !started; tries++) {
    if (name2 === void 0) {
      name2 = (await io.ask("Pick a name for this Orcie (3 to 32 characters: a-z, 0-9 and inner -): ") ?? "").trim().toLowerCase();
      if (name2 === "") {
        io.log("No name given. Nothing was changed.");
        return 1;
      }
    }
    const nc = await io.post("/api/cloud/device/name-check", { name: name2 }).catch(() => ({ status: 0, json: void 0 }));
    const ncs = nc.status === 200 ? plain(nc.json?.["status"]) : "";
    if (ncs === "taken" || ncs === "held" || ncs === "reserved" || ncs === "invalid") {
      io.log(ncs === "held" ? `${plain(name2)} is being held; pick another.` : ncs === "taken" ? `${plain(name2)} is taken; pick another.` : ncs === "reserved" ? "That name is reserved. Pick another." : "Names are 3 to 32 characters: a-z, 0-9 and inner -. Pick another.");
      name2 = void 0;
      continue;
    }
    const r = await io.post("/api/cloud/device/start", { name: name2 });
    const j = r.json;
    if (r.status === 200 && typeof j?.["userCode"] === "string" && typeof j["linkUrl"] === "string") {
      started = { userCode: plain(j["userCode"]), linkUrl: plain(j["linkUrl"]), keyPrefix: plain(j["keyPrefix"]) };
      break;
    }
    const code = plain(j?.["code"] ?? j?.["error"]);
    if (r.status === 409 && code === "already_registered") {
      io.log("This Orcie is already linked to the cloud. Disconnect it first (Settings, or `sudo orcie disconnect`), then run this again.");
      return 1;
    }
    if (r.status === 400) {
      io.log(code === "name_reserved" ? "That name is reserved. Pick another." : "Names are 3 to 32 characters: a-z, 0-9 and inner -. Pick another.");
      name2 = opts.name !== void 0 ? void 0 : void 0;
      if (opts.name !== void 0) return 1;
      continue;
    }
    io.log(r.status === 502 ? "The cloud can't be reached. Check the network and run `orcie connect` again; this Orcie works on your home network meanwhile." : r.status === 429 ? "Too many tries; wait a minute and run `orcie connect` again." : `Could not start the link (${r.status}${code ? `: ${code}` : ""}).`);
    return 1;
  }
  if (!started) {
    io.log("No usable name. Nothing was changed.");
    return 1;
  }
  io.log(`Open ${started.linkUrl} on your phone or laptop, sign in (Google or an email address), and type this code there:
`);
  io.log(`    ${started.userCode}
`);
  io.log((io.qr ?? qrText)(started.linkUrl));
  io.log(`
The code works for 10 minutes. The page shows this Orcie's key starting ${started.keyPrefix}; compare it, and only go on if you just ran this command yourself.`);
  io.log("Waiting for you to approve it there...");
  const until = io.now() + LIFE_MS;
  for (; ; ) {
    if (io.now() > until) {
      await io.post("/api/cloud/device/cancel");
      io.log("The code ran out. Nothing was linked. Run `orcie connect` again.");
      return 1;
    }
    const p = await io.post("/api/cloud/device/poll");
    const pj = p.json;
    if (p.status !== 200) {
      io.log(`The server stopped answering (${p.status}). Nothing was linked.`);
      return 1;
    }
    if (pj?.state === "failed") {
      io.log(WHY[plain(pj.code)] ?? `Not linked (${plain(pj.code)}).`);
      return 1;
    }
    if (pj?.state === "none" || pj?.state === "done") {
      io.log("No link is in progress.");
      return 1;
    }
    if (pj?.state === "confirm") {
      const who = plain(pj.email), as = plain(pj.name);
      const c = await io.post("/api/cloud/device/confirm", skippedTwoStep ? { twoStep: "skip" } : void 0);
      const cj = c.json;
      if (c.status !== 200 || cj?.state !== "done") {
        io.log(WHY[plain(cj?.code)] ?? `Not linked (${c.status}).`);
        return 1;
      }
      io.log(`
Linked to ${who} as owner of "${as}". Wrong account? Run sudo orcie disconnect.`);
      io.log("Sign in at its cloud address with the same account.");
      return 0;
    }
    await io.sleep(POLL_MS);
  }
}

// packages/server/src/cli/ops.ts
var MIRROR_VARS = ["ORCIE_NODE_IMAGE", "ORCIE_NPM_REGISTRY", "ORCIE_APT_MIRROR", "ORCIE_PROTOC_BASE", "ORCIE_FFMPEG_BASE", "ORCIE_WHISPER_SRC_BASE", "ORCIE_WHISPER_BASE"];
function imageRegistryOf(env, release2, testBuild2) {
  const v = env.ORCIE_IMAGE_REGISTRY?.trim();
  if (v === "off") return { noRegistry: { why: "off" } };
  if (v) return /^[a-z0-9.-]+(:[0-9]+)?(\/[a-z0-9._-]+)*$/.test(v) ? { imageRegistry: v.replace(/\/+$/, "") } : { noRegistry: { why: "invalid", value: v } };
  if (!release2) return {};
  if (testBuild2) return { noRegistry: { why: "test-build" } };
  const vars = MIRROR_VARS.filter((k) => env[k]);
  return vars.length > 0 ? { noRegistry: { why: "mirrors", vars } } : { imageRegistry: "ghcr.io/automapal" };
}
function noRegistryText(d, tag) {
  const cant = "and this install (the single binary) can't build images itself.";
  const n2 = d.noRegistry;
  if (d.imageRegistry && !d.buildId) return `There's no prebuilt ${tag} for this package (it has no release build id), ${cant}`;
  if (!n2) return `Couldn't pull the prebuilt ${tag}: no image registry is set (ORCIE_IMAGE_REGISTRY), ${cant}`;
  switch (n2.why) {
    case "off":
      return `Couldn't pull the prebuilt ${tag}: ORCIE_IMAGE_REGISTRY=off turns pulling off, ${cant} Unset ORCIE_IMAGE_REGISTRY, then run setup again.`;
    case "invalid":
      return `Couldn't pull the prebuilt ${tag}: ORCIE_IMAGE_REGISTRY (${JSON.stringify(n2.value)}) isn't a registry address like ghcr.io/automapal, ${cant} Fix or unset it, then run setup again.`;
    case "test-build":
      return `Couldn't pull the prebuilt ${tag}: this is a test build (TEST-BUILD), which has no published images, ${cant} Set ORCIE_IMAGE_REGISTRY to a registry that has this build's images, or use a clone.`;
    case "mirrors":
      return `Couldn't pull the prebuilt ${tag}: a mirror setting (${n2.vars.join(", ")}) means build here instead of pulling, ${cant} Unset it (or set ORCIE_IMAGE_REGISTRY), then run setup again.`;
  }
}
var NO_ENGINE_ENV = { platform: "other", host: { cpus: 4, memGiB: 16 }, home: "/nonexistent", path: "", exists: () => false };
var engineIo = (d, yes) => ({
  env: d.engineEnv ?? NO_ENGINE_ENV,
  cask: d.prebuilt === true,
  interactive: d.interactive === true,
  yes,
  run: d.run,
  log: d.log,
  confirm: d.confirm,
  sleep: d.sleep,
  now: d.now ?? Date.now,
  ...d.startDetached ? { start: d.startDetached } : {}
});
var DEFAULT_PORT2 = 8088;
var DEFAULT_IMAGE = "orcie-agent:1";
var CODEX_IMAGE = "orcie-agent-codex:1";
var GEMINI_IMAGE = "orcie-agent-gemini:1";
function imageTag(buildId) {
  if (!buildId) return "1";
  const t = buildId.replace(/\+/g, "-").replace(/[^A-Za-z0-9_.-]/g, "_").slice(0, 128);
  return /^[A-Za-z0-9_]/.test(t) ? t : `b${t.slice(0, 127)}`;
}
function reinstallLine(d) {
  if ((d.engineEnv?.platform ?? process.platform) === "darwin") return "Reinstall Orcie (brew reinstall --cask automapal/tap/orcie).";
  return `Reinstall Orcie (${d.serverMode === true ? REINSTALL : REINSTALL.replace(" | sudo sh", " | sh")}).`;
}
var imagesFor = (buildId) => {
  const t = imageTag(buildId);
  return { agent: `orcie-agent:${t}`, browser: `orcie-browser:${t}`, codex: `orcie-agent-codex:${t}`, gemini: `orcie-agent-gemini:${t}`, connectors: `orcie-connectors:${t}` };
};
var agentImageOf = (s, img) => s.image.startsWith("orcie-agent:") ? img.agent : s.image;
function namespaceFor(dataDir2, os = process.platform) {
  const p = canonicalPath(dataDir2);
  return createHash5("sha256").update(os === "win32" ? p.toLowerCase() : p).digest("hex").slice(0, 12);
}
function canonicalPath(p) {
  const rest2 = [];
  let cur = resolve(p);
  for (; ; ) {
    try {
      return join7(realpathSync3(cur), ...rest2.reverse());
    } catch {
    }
    const up2 = resolve(cur, "..");
    if (up2 === cur) return resolve(p);
    rest2.push(basename(cur));
    cur = up2;
  }
}
async function imageBuild(d, image) {
  const r = await d.run("docker", ["image", "inspect", "--format", `{{ index .Config.Labels "${IMAGE_BUILD_LABEL}" }}`, image]);
  const v = r.code === 0 ? r.stdout.trim() : "";
  return v && v !== "<no value>" ? v : void 0;
}
function imageContextOf(env, root2, exists = existsSync6) {
  const c = env["ORCIE_IMAGE_CONTEXT"];
  return c && exists(join7(c, "packages/agent/Dockerfile")) ? c : root2;
}
async function obtainImage(d, file, tag, label) {
  if (d.buildId && await imageBuild(d, tag) === d.buildId) return { ok: true, how: "kept" };
  const cantBuild = d.bundled === true && !existsSync6(join7(d.imageContext ?? d.root, file));
  if (d.buildId && d.imageRegistry) {
    const remote = `${d.imageRegistry}/${tag}`;
    d.log(`Downloading ${tag} (prebuilt for this release)...`);
    const p = await d.run("docker", ["pull", remote], { inherit: true });
    if (p.code === 0 && await imageBuild(d, remote) === d.buildId && (await d.run("docker", ["tag", remote, tag])).code === 0) {
      await d.run("docker", ["image", "rm", remote]);
      return { ok: true, how: "pulled" };
    }
    if (!cantBuild) d.log(`The prebuilt ${tag} isn't available; building it here instead (this takes a few minutes).`);
  }
  if (cantBuild) {
    if (d.imageContextSet && !existsSync6(join7(d.imageContextSet, file))) {
      d.log(`ORCIE_IMAGE_CONTEXT is ${d.imageContextSet}, which has no ${file}, so there are no image build files to build ${tag} from. Unset ORCIE_IMAGE_CONTEXT (the binary then writes its own) or point it at a folder that has ${file}.`);
    }
    d.log(d.buildId && d.imageRegistry ? `Couldn't pull the prebuilt ${tag} from ${d.imageRegistry}, and this install (the single binary) can't build images itself. Check that this machine can reach ${d.imageRegistry}, then run setup again.` : noRegistryText(d, tag));
    return { ok: false, how: "failed" };
  }
  const r = await d.run("docker", ["build", "-f", file, "-t", tag, ...label, "."], { cwd: d.imageContext ?? d.root, inherit: true });
  return r.code === 0 ? { ok: true, how: "built" } : { ok: false, how: "failed" };
}
function wantedProviderImages(d, s) {
  const names = d.credentials.list("provider");
  const signedIn = (p) => names.some((n2) => n2 === p || n2.startsWith(`${p}--`));
  return { codex: s?.codexImage !== void 0 || signedIn("openai"), gemini: s?.geminiImage !== void 0 || signedIn("gemini") };
}
async function buildImages(d, want, hadCodex, hadGemini = false) {
  if (d.mirrors && !d.mirrors.ok) {
    d.log(`Not building the images: ${d.mirrors.error}.`);
    return { agent: false };
  }
  const label = [...d.buildId ? ["--label", `${IMAGE_BUILD_LABEL}=${d.buildId}`] : [], ...mirrorBuildArgs(d.mirrors?.mirrors)];
  const img = imagesFor(d.buildId);
  const r = await obtainImage(d, "packages/agent/Dockerfile", img.agent, label);
  if (!r.ok) {
    d.log("Building the agent image failed (see above).");
    return { agent: false };
  }
  const b = await obtainImage(d, "packages/browser/Dockerfile", img.browser, label);
  if (!b.ok) d.log("Building the browser image failed (see above). Agents work; an agent's browser will not start until setup builds it.");
  const k = await obtainImage(d, "packages/connectors/Dockerfile", img.connectors, label);
  if (!k.ok) d.log("Building the plugins image failed (see above). Agents work; local MCP plugins will not start until setup builds it.");
  const c = want.codex ? await obtainImage(d, "packages/agent/Dockerfile.codex", img.codex, label) : void 0;
  if (c && !c.ok) d.log(`Building the Codex (OpenAI) agent image failed (see above). Claude agents work; OpenAI agents are ${hadCodex ? "no longer" : "not"} offered until it is built again (add OpenAI on the page under Settings \u2192 AI providers).`);
  const g = want.gemini ? await obtainImage(d, "packages/agent/Dockerfile.gemini", img.gemini, label) : void 0;
  if (g && !g.ok) d.log(`Building the Gemini agent image failed (see above). Other agents work; Gemini agents are ${hadGemini ? "no longer" : "not"} offered until it is built again (add Gemini on the page under Settings \u2192 AI providers).`);
  return { agent: true, ...c ? { codex: c.ok } : {}, ...g ? { gemini: g.ok } : {} };
}
async function addMissingImages(d, s0) {
  if (s0.mode !== "docker" || !d.buildId || d.mirrors && !d.mirrors.ok) return { s: s0, added: [] };
  let s = s0;
  const img = imagesFor(d.buildId);
  const label = ["--label", `${IMAGE_BUILD_LABEL}=${d.buildId}`, ...mirrorBuildArgs(d.mirrors?.ok ? d.mirrors.mirrors : void 0)];
  const wanted = wantedProviderImages(d, s);
  const want = [
    ...!s.codexImage && wanted.codex ? [{ key: "codex", name: "Codex (OpenAI)", file: "packages/agent/Dockerfile.codex", tag: img.codex, record: { codexImage: CODEX_IMAGE } }] : [],
    ...!s.geminiImage && wanted.gemini ? [{ key: "gemini", name: "Gemini", file: "packages/agent/Dockerfile.gemini", tag: img.gemini, record: { geminiImage: GEMINI_IMAGE } }] : []
  ].filter((x) => s.triedImages?.[x.key] !== d.buildId);
  const added = [];
  for (const x of want) {
    d.log(`${x.name} agents aren't set up on this Orcie yet. Building the ${x.name} agent image (this can take a few minutes)...`);
    const r = await obtainImage(d, x.file, x.tag, label);
    if (r.ok) {
      s = { ...s, ...x.record };
      added.push(x.name);
      d.log(`${x.name} agents are now available.`);
    } else {
      s = { ...s, triedImages: { ...s.triedImages ?? {}, [x.key]: d.buildId } };
      d.log(`Building the ${x.name} agent image failed (see above). Other agents work; run \`${localCmd(d, "setup")}\` to try again.`);
    }
    writeSettings(d, s);
  }
  return { s, added };
}
var settingsFile = (d) => join7(d.dataDir, "settings.json");
var pidFile = (d) => join7(d.dataDir, "server.pid");
var lockHolder = (d) => {
  try {
    const f = join7(d.dataDir, "server.lock");
    const n2 = Number(readFileSync5(f, "utf8").trim());
    return Number.isInteger(n2) && n2 > 0 && statSync5(f).mtimeMs >= Date.now() - uptime() * 1e3 ? n2 : void 0;
  } catch {
    return void 0;
  }
};
var logFile = (d) => join7(d.dataDir, "server.log");
var orcieCmd = (d, args, bin = "orcie") => `${bin} ${args}${d.stack ? ` --stack=${d.stack.name}` : ""}`;
var localCmd = (d, args) => orcieCmd(d, args, d.prebuilt ? "orcie" : "./orcie");
var stoppedMark = (d) => join7(d.dataDir, "stopped");
var buildingMark = (d) => join7(d.dataDir, "images-building");
var BUILDING_MAX_MS = 30 * 6e4;
function imagesBuilding(d, now = Date.now()) {
  try {
    const t = Date.parse(readFileSync5(buildingMark(d), "utf8").trim());
    return Number.isFinite(t) && now - t < BUILDING_MAX_MS;
  } catch {
    return false;
  }
}
var url = (port) => `http://127.0.0.1:${port}`;
function readSettings(d) {
  try {
    const j = JSON.parse(readFileSync5(settingsFile(d), "utf8"));
    if (j.version === 1 && Number.isInteger(j.port) && (j.mode === "docker" || j.mode === "fake") && typeof j.image === "string" && typeof j.model === "string") return j;
  } catch {
  }
  return void 0;
}
function writeSettings(d, s) {
  mkdirSync6(d.dataDir, { recursive: true, mode: 448 });
  writeFileSync6(settingsFile(d), JSON.stringify(s, null, 2) + "\n", { mode: 384 });
}
var readPid = (d) => {
  try {
    const n2 = Number(readFileSync5(pidFile(d), "utf8").trim());
    return Number.isInteger(n2) && n2 > 0 ? n2 : void 0;
  } catch {
    return void 0;
  }
};
var SETUP_HELP = [
  "Usage: orcie setup [--fake|--docker] [--yes] [--port=N]",
  "       sudo orcie setup [--yes] [--port=N] [--name=NAME]   (Linux: a system service; --server is optional)",
  "Checks this machine, builds the agent images and starts Orcie on 127.0.0.1. --yes asks nothing; --port picks the local web port.",
  "AI providers are signed in on the page (Settings \u2192 AI providers) or with `orcie provider signin <name>`."
].join("\n");
var SETUP_PROVIDER_NEXT = "Next: sign in to an AI provider on the page (Settings \u2192 AI providers).";
var validPort = (n2) => Number.isInteger(n2) && n2 >= 1024 && n2 <= 65535;
async function checkPrerequisites(d, mode) {
  const major = Number(d.nodeVersion.replace(/^v/, "").split(".")[0]);
  const nodeFix = d.prebuilt && d.os === "linux" ? "Orcie's bundled Node.js is too old. Reinstall Orcie with its installer to restore the supported version." : "Install Node.js 22 or newer from nodejs.org (or your version manager) and open a new terminal.";
  const out = d.ownNode ? [] : [{ name: "Node.js 22 or newer", ok: major >= 22, detail: d.nodeVersion, fix: nodeFix, required: true }];
  const probe2 = async (name2, cmd2, args, fix, required) => {
    const r = await d.run(cmd2, args).catch(() => ({ code: 127, stdout: "", stderr: "" }));
    out.push({ name: name2, ok: r.code === 0, detail: r.code === 0 ? r.stdout.trim().split("\n")[0] ?? "" : "not found or not running", fix, required });
  };
  await probe2("git", "git", ["--version"], "Install git (macOS: `xcode-select --install`; Linux: your package manager).", false);
  return out;
}
async function cloneOffers(d, checks, mode, yes) {
  const io = engineIo(d, yes);
  const mac = io.env.platform === "darwin";
  const brew = mac ? findCommand(io.env, "brew") : void 0;
  const missing = (name2) => checks.some((c) => c.name === name2 && !c.ok);
  if (missing("Node.js 22 or newer") && brew && await offer(io, "Install Node.js 22 with Homebrew now? (free, no admin password)")) {
    const r = await d.run(brew, ["install", "node@22"], { inherit: true });
    d.log(r.code === 0 ? "Node.js 22 is installed. Open a new Terminal window and run `./orcie setup` again." : "Homebrew couldn't install Node.js 22. Run `brew install node@22` to see why.");
    return 1;
  }
  if (missing("git") && mac && await offer(io, "Install git (Apple's free command line tools) now? A window opens; follow it.")) {
    await d.run("xcode-select", ["--install"]);
    d.log("When that window has finished, git is ready. Setup carries on without it.");
  }
  return void 0;
}
async function status(d) {
  const s = readSettings(d);
  const providers = d.credentials.list("provider");
  if (!s) return { setUp: false, running: false, providers };
  const pid = readPid(d);
  const health = await d.get(`${url(s.port)}/api/health`);
  const running = health?.status === 200 && pid !== void 0 && d.alive(pid);
  let version2, build2, betasDropped = [], betasDroppedMore = false;
  if (running) {
    const token = (() => {
      try {
        return readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
      } catch {
        return "";
      }
    })();
    const st = await d.get(`${url(s.port)}/api/status`, token ? { authorization: `Bearer ${token}` } : {});
    const b = st?.status === 200 ? st.body : void 0;
    version2 = b?.version;
    build2 = b?.build;
    if (Array.isArray(b?.betasDropped)) betasDropped = b.betasDropped.filter((x) => typeof x === "string" && /^[a-z0-9()-][a-z0-9 ()-]{0,59}$/.test(x)).slice(0, 16);
    betasDroppedMore = b?.betasDroppedMore === true;
  }
  return {
    setUp: true,
    running,
    ...running && pid !== void 0 ? { pid } : {},
    port: s.port,
    ...running ? { url: url(s.port) } : {},
    mode: s.mode,
    ...version2 ? { version: version2 } : {},
    ...build2 ? { build: build2 } : {},
    providers,
    ...betasDropped.length ? { betasDropped, betasDroppedMore } : {}
  };
}
var RELAY_TRUST_LINE = "Your public address goes through the Automapal cloud, which could read or change this traffic. 127.0.0.1 does not.";
async function printStatus(d) {
  const st = await status(d);
  if (!st.setUp) {
    d.log(`Not set up yet in ${d.dataDir}. Run \`${localCmd(d, "setup")}\`.`);
    return 1;
  }
  d.log(`Data:      ${d.dataDir}`);
  d.log(`Stack:     ${st.running ? "running" : imagesBuilding(d) ? "starting: building the agent images (a new version; several minutes)" : "stopped"}${st.pid ? ` (pid ${st.pid})` : ""}`);
  d.log(`Address:   ${st.url ?? `http://127.0.0.1:${st.port} (not running)`}`);
  d.log(`Mode:      ${st.mode === "fake" ? "fake provider (no Docker, no AI account)" : "real agents in containers"}`);
  if (st.version) d.log(`Release:   ${st.version}${st.build ? ` (${st.build})` : ""}`);
  d.log(`Providers: ${st.providers.length ? st.providers.join(", ") : "none signed in"}`);
  if (st.betasDropped?.length) d.log(`Left out:  Claude features not on Orcie's list, since start: ${st.betasDropped.join(", ")}${st.betasDroppedMore ? ", and more" : ""}. Turns went on without them; update Orcie if replies look wrong.`);
  let cloud;
  try {
    cloud = d.cloudName?.();
  } catch {
    cloud = void 0;
  }
  if (cloud) {
    d.log(`Cloud:     ${cloud}`);
    let cert;
    try {
      cert = d.cloudCert?.();
    } catch {
      cert = void 0;
    }
    if (cert && Date.parse(cert.notAfter) > Date.now()) {
      d.log("           Your public address is encrypted from your browser to this Orcie; the Automapal cloud passes it on but can't read it.");
      d.log(`           Certificate until ${cert.notAfter.slice(0, 10)}`);
      d.log(`Certificate: SPKI sha256 ${cert.fingerprint}`);
    } else d.log(`           ${RELAY_TRUST_LINE}`);
  }
  const vm = readVmHardening(d.dataDir);
  if (vm?.own && vm.gateway !== "on") d.log(`Warning:   agents can reach this computer's localhost (Orcie's VM firewall rule isn't set). Run \`${orcieCmd(d, "doctor", "orcie")}\`.`);
  if (vm?.own && vm.profile !== "loaded") d.log(`Warning:   the agents' browser is off (its security profile isn't loaded in Orcie's VM). Run \`${orcieCmd(d, "doctor", "orcie")}\`.`);
  if (vm?.shared && vm.consent !== true) d.log(`Warning:   the agents' browser is off: Orcie may not load its security profile into your Colima VM. Run \`${orcieCmd(d, "browser-profile on", "orcie")}\` to allow it.`);
  if (vm?.shared && vm.consent === true && vm.profile !== "loaded") d.log(`Warning:   the agents' browser is off (its security profile isn't loaded in your Colima VM). Run \`${orcieCmd(d, "doctor", "orcie")}\`.`);
  return st.running ? 0 : 1;
}
var SERVER_ENV_PASSTHROUGH = ["ORCIE_DISK_LIMIT", "ORCIE_DISK_GB", "ORCIE_BROWSER_DISK_GB", "XDG_CONFIG_HOME", "ORCIE_REQUIRE_2FA", "ORCIE_SERVER_KEY", "ORCIE_OWNER_EMAIL", "ORCIE_EXTERNAL_HOST", "ORCIE_EXTERNAL_PORT", "ORCIE_PEER_HOST", "ORCIE_PEER_PORT", "ORCIE_INSTANCE_NAME", "ORCIE_SERVER_MODE", "ORCIE_SHARED_AGENTS", "ORCIE_DISK_CLEANUP"];
var passthroughEnv = (env) => Object.fromEntries(SERVER_ENV_PASSTHROUGH.flatMap((k) => env[k] ? [[k, env[k]]] : []));
async function up(d, o = {}) {
  const s0 = readSettings(d);
  if (!s0) {
    d.log(`Not set up yet. Run \`${localCmd(d, "setup")}\` first.`);
    return 1;
  }
  if (s0.mode === "docker" && !d.buildId) {
    if (d.prebuilt) {
      d.log(`This Orcie install is damaged: its RELEASE file doesn't name a valid version and commit, so the agent images can't be checked. ${reinstallLine(d)}`);
      return 1;
    }
    d.log("Warning: can't tell which build this checkout is (no git?), so the agent images aren't checked against it.");
  }
  const st = await status(d);
  if (st.running) {
    if (!d.buildId || st.build === d.buildId) {
      if (s0.mode === "docker") await hardenVm(engineIo(d, false), d.root, d.dataDir, { ask: true });
      const m = await addMissingImages(d, s0);
      if (m.added.length === 0) {
        d.log(`Already running at ${url(s0.port)}`);
        return 0;
      }
      d.log(`Restarting Orcie so it offers ${m.added.join(" and ")} agents. Running turns finish first; the agents and their storage are kept.`);
      await drainServer(d, o.drainTimeoutMs);
      const stopped0 = await down(d, void 0, { restart: true }).catch(async (e) => {
        await endDrain(d);
        throw e;
      });
      if (stopped0 !== 0) {
        await endDrain(d);
        return stopped0;
      }
      return up(d);
    }
    d.log(`Restarting Orcie because this is a new build (${d.buildId}; running ${st.build ?? "an unknown build"}). Running turns finish first; the agents and their storage are kept.`);
    await drainServer(d, o.drainTimeoutMs);
    const stopped = await down(d, void 0, { restart: true }).catch(async (e) => {
      await endDrain(d);
      throw e;
    });
    if (stopped !== 0) {
      await endDrain(d);
      return stopped;
    }
  }
  if (s0.mode === "docker" && !o.fromSetup) {
    const signedIn = d.credentials.list("provider");
    if (signedIn.length === 0) d.log(`No AI provider is signed in: agents wait until you sign in (on the page under Settings \u2192 AI providers, or \`${localCmd(d, "provider signin <name>")}\`).`);
    for (const [pid2, name2, has] of [["openai", "OpenAI", s0.codexImage !== void 0], ["gemini", "Gemini", s0.geminiImage !== void 0]]) {
      if (signedIn.includes(pid2) && !has) d.log(`${name2} is signed in but its agent image isn't set up, so nothing runs on it yet: build it on the page under Settings \u2192 AI providers, or run \`${localCmd(d, "setup")}\` again.`);
    }
  }
  if (s0.mode === "docker") {
    const e = await ensureEngine(engineIo(d, false), "up");
    if (!e.ok) {
      d.log(e.fix);
      return 1;
    }
    await hardenVm(engineIo(d, false), d.root, d.dataDir, { ask: true });
  }
  if (!await d.portFree(s0.port)) {
    d.log(`Port ${s0.port} is in use by something else. Run \`${localCmd(d, "setup")}\` to choose another port.`);
    return 1;
  }
  if (!d.bundled && !existsSync6(join7(d.root, "packages/server/dist/main.js"))) {
    d.log(`The server is not built. Run \`${localCmd(d, "setup")}\`.`);
    return 1;
  }
  let s = s0;
  if (s.mode === "docker" && !s.dockerNamespace) {
    s = { ...s, dockerNamespace: namespaceFor(d.dataDir) };
    writeSettings(d, s);
  }
  const img = imagesFor(d.buildId);
  const offered = { codex: s.codexImage, gemini: s.geminiImage };
  const rebuildImages = async () => {
    if (s.mode === "docker" && d.buildId) {
      try {
        const stale = [...s.image.startsWith("orcie-agent:") ? [img.agent] : [], img.browser, img.connectors, ...s.codexImage ? [img.codex] : [], ...s.geminiImage ? [img.gemini] : []];
        const old = [];
        for (const i of stale) if (await imageBuild(d, i) !== d.buildId) old.push(i);
        if (old.length) {
          d.log(`The agent images are not from this Orcie (${d.buildId}): ${old.join(", ")}. Rebuilding them (this can take a few minutes)...`);
          const built = await buildImages(d, wantedProviderImages(d, s), s.codexImage !== void 0, s.geminiImage !== void 0);
          if (!built.agent) {
            d.log(`Agents can't start on an image from another build. Run \`${localCmd(d, "setup")}\`.`);
            return 1;
          }
          if (s.codexImage && !built.codex) {
            const { codexImage: _dropped, ...rest2 } = s;
            s = rest2;
            writeSettings(d, s);
          }
          if (s.geminiImage && !built.gemini) {
            const { geminiImage: _dropped, ...rest2 } = s;
            s = rest2;
            writeSettings(d, s);
          }
          if (built.codex === false || built.gemini === false) {
            s = { ...s, triedImages: { ...s.triedImages ?? {}, ...built.codex === false ? { codex: d.buildId } : {}, ...built.gemini === false ? { gemini: d.buildId } : {} } };
            writeSettings(d, s);
          }
          if (!s.codexImage && built.codex) {
            s = { ...s, codexImage: CODEX_IMAGE };
            writeSettings(d, s);
          }
          if (!s.geminiImage && built.gemini) {
            s = { ...s, geminiImage: GEMINI_IMAGE };
            writeSettings(d, s);
          }
        }
        s = (await addMissingImages(d, s)).s;
      } finally {
        rmSync5(buildingMark(d), { force: true });
      }
    }
    if (s.codexImage !== offered.codex || s.geminiImage !== offered.gemini) d.log(`The agent images are ready. Providers added by this build appear after the next restart (\`${orcieCmd(d, "restart", "orcie")}\`).`);
    return 0;
  };
  mkdirSync6(d.dataDir, { recursive: true, mode: 448 });
  rmSync5(stoppedMark(d), { force: true });
  const env = {
    ...d.stack ? { ORCIE_PEER_PORT: String(d.stack.peerPort) } : {},
    ORCIE_PORT: String(s.port),
    ORCIE_HOST: "127.0.0.1",
    ORCIE_DATA_DIR: d.dataDir,
    ORCIE_WORKSPACE: d.workspaceId,
    ORCIE_WEB_DIR: join7(d.root, "apps/web/dist"),
    ORCIE_MODEL: s.model,
    ORCIE_HR: "1",
    ...s.mode === "docker" ? {
      ORCIE_AGENT_IMAGE: agentImageOf(s, img),
      ORCIE_BROWSER_IMAGE: img.browser,
      ORCIE_CONNECTORS_IMAGE: img.connectors,
      ...s.codexImage ? { ORCIE_CODEX_IMAGE: img.codex } : {},
      ...s.geminiImage ? { ORCIE_GEMINI_IMAGE: img.gemini } : {},
      ...s.dockerNamespace ? { ORCIE_DOCKER_NAMESPACE: s.dockerNamespace } : {}
    } : {},
    ...s.lanPort ? { ORCIE_LAN_PORT: String(s.lanPort) } : {},
    ...typeof s.name === "string" && ORCIE_NAME_RE.test(s.name) ? { ORCIE_INSTANCE_NAME: s.name } : {},
    ...s.diskCleanup === false ? { ORCIE_DISK_CLEANUP: "off" } : {},
    ...s.tailscalePort && s.tailscaleName ? { ORCIE_TAILSCALE_PORT: String(s.tailscalePort), ORCIE_TAILSCALE_NAME: s.tailscaleName } : {},
    ...s.publicHost && s.publicPort ? { ORCIE_PUBLIC_HOST: s.publicHost, ORCIE_PUBLIC_PORT: String(s.publicPort) } : {},
    // The server reports these in /api/status and refuses to start an agent from an image labelled with another build.
    ...d.buildId ? { ORCIE_BUILD: d.buildId, ORCIE_VERSION: d.buildId.split("+")[0] } : {}
  };
  const holder = lockHolder(d);
  if (holder !== void 0 && d.alive(holder)) {
    d.log(`Another Orcie server (pid ${holder}) is already using ${d.dataDir}. Run "${orcieCmd(d, "down")}" first.`);
    return 1;
  }
  const refused = d.mayNotStart?.();
  if (refused !== void 0) {
    d.log(refused);
    return 1;
  }
  if (s.mode === "docker" && d.buildId) {
    try {
      writeFileSync6(buildingMark(d), `${(/* @__PURE__ */ new Date()).toISOString()}
`, { mode: 384 });
    } catch {
    }
  }
  const pid = d.spawnServer(env);
  writeFileSync6(pidFile(d), `${pid}
`, { mode: 384 });
  for (let i = 0; i < 100; i++) {
    if ((await d.get(`${url(s.port)}/api/health`))?.status === 200) {
      d.log(`Running at ${url(s.port)}`);
      const rc = await rebuildImages();
      return rc;
    }
    if (!d.alive(pid)) {
      rmSync5(buildingMark(d), { force: true });
      d.log(`The server stopped right after starting. See ${logFile(d)}`);
      rmSync5(pidFile(d), { force: true });
      return 1;
    }
    await d.sleep(300);
  }
  rmSync5(buildingMark(d), { force: true });
  d.log(`The server did not answer in time. See ${logFile(d)}`);
  return 1;
}
var DRAIN_TIMEOUT_MS = 10 * 6e4;
async function drainServer(d, timeoutMs = DRAIN_TIMEOUT_MS, took) {
  const s = readSettings(d);
  if (!s) return 0;
  const token = (() => {
    try {
      return readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
    } catch {
      return "";
    }
  })();
  if (!token) return 0;
  const h = { authorization: `Bearer ${token}` };
  const api = `${url(s.port)}/api/local/drain`;
  const left = (r) => r?.status === 200 ? r.body : void 0;
  const ttlMs = timeoutMs + 6e4;
  let st = left(await d.post(api, h, { json: { on: true, ttlMs } }).catch(() => void 0));
  if (!st) return 0;
  if (took) took.drained = st.draining === true;
  let waited = 0, said = -1;
  while ((st.running?.length ?? 0) > 0 && waited < timeoutMs && !st.skip) {
    const n2 = st.running.length;
    if (n2 !== said) {
      d.log(`Updating Orcie: waiting for ${n2} running turn${n2 === 1 ? "" : "s"} to finish (${st.running.map((r) => r.name ?? "an agent").join(", ")}).`);
      said = n2;
    }
    await d.sleep(1e3);
    waited += 1e3;
    st = left(await d.get(api, h).catch(() => void 0));
    if (!st) return 0;
  }
  const cut = st.running?.length ?? 0;
  if (cut > 0) {
    if (st.skip) d.log(`Update now: restarting with ${cut} turn${cut === 1 ? "" : "s"} still running. Each is retried once after the restart.`);
    else d.log(`${cut} turn${cut === 1 ? " was" : "s were"} still running after ${Math.round(timeoutMs / 1e3)} s; restarting anyway. Each is retried once after the restart.`);
    await d.post(api, h, { json: { on: true, cut, ttlMs } }).catch(() => void 0);
  }
  return cut;
}
async function endDrain(d) {
  const s = readSettings(d);
  const token = (() => {
    try {
      return readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
    } catch {
      return "";
    }
  })();
  if (!s || !token) return;
  await d.post(`${url(s.port)}/api/local/drain`, { authorization: `Bearer ${token}` }, { json: { on: false } }).catch(() => void 0);
}
async function down(d, graceMs = 15e3, o = {}) {
  const s = readSettings(d);
  const where = `${d.dataDir}${s ? `, port ${s.port}` : ""}`;
  const pid = readPid(d);
  const serverRan = pid !== void 0 && d.alive(pid);
  if (serverRan) {
    const token = (() => {
      try {
        return readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
      } catch {
        return "";
      }
    })();
    const asked = s && token ? (await d.post(`${url(s.port)}/api/local/stop`, { authorization: `Bearer ${token}` }).catch(() => void 0))?.status === 202 : false;
    if (!asked && d.os !== "win32") d.signal(pid, "SIGTERM");
    let waited = 0;
    while (d.alive(pid) && waited < graceMs) {
      await d.sleep(200);
      waited += 200;
    }
    if (d.alive(pid)) {
      d.signal(pid, "SIGKILL");
      d.log("The server did not stop in time and was killed.");
    }
  }
  rmSync5(pidFile(d), { force: true });
  if (s) {
    try {
      writeFileSync6(stoppedMark(d), `${(/* @__PURE__ */ new Date()).toISOString()}
`, { mode: 384 });
    } catch {
    }
  }
  const r = s?.mode === "docker" ? await d.runtime.stopAll().catch((e) => e instanceof ContainersLeftRunning ? e : new ContainersLeftRunning(0, void 0)) : 0;
  const left = r instanceof ContainersLeftRunning ? r : void 0;
  const stopped = left ? left.stopped : r;
  if (left) {
    const part = `Stopped (${where}) only in part: ${left.message}.${stopped ? ` ${stopped} agent container${stopped === 1 ? "" : "s"} stopped.` : ""}`;
    if (o.restart) {
      d.log(`${part} Starting Orcie again anyway; if agents misbehave, check that Docker is running, then run \`orcie restart\`.`);
      return 0;
    }
    d.log(`${part} Check that Docker is running, then run \`orcie down\` again.`);
    return 1;
  }
  if (!serverRan && stopped === 0) {
    d.log(`Nothing was running for ${where}.`);
    return 1;
  }
  d.log(`Stopped (${where}).${stopped ? ` ${stopped} agent container${stopped === 1 ? "" : "s"} stopped; their storage is kept.` : ""}`);
  return 0;
}
var ORCIE_NAME_RE = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;
function setupSteps(d, all) {
  const total = all.length;
  return (key) => {
    const i = all.findIndex((s) => s.key === key);
    if (i >= 0) d.log(`
${i + 1}/${total} ${all[i].key}: ${all[i].text}`);
  };
}
async function setup(d, flags = {}) {
  const prior = readSettings(d);
  const mode = flags.fake === true ? "fake" : flags.fake === false ? "docker" : prior?.mode ?? "docker";
  if (mode === "fake" && d.prebuilt && !d.testBuild) {
    d.log("Fake mode is for development and tests; this is a release install, so it isn't available. Run `orcie setup` without --fake. Nothing changed.");
    return 1;
  }
  d.log(mode === "fake" ? "Setup (fake mode: no Docker, no AI account; for trying things out and CI)." : "Setup: this checks your machine, builds the agent image and starts Orcie.");
  d.log("Nothing is installed with sudo and nothing is deleted.\n");
  const asking = d.interactive === true && flags.yes !== true && !prior && d.serverMode !== true;
  let linked;
  try {
    linked = d.cloudName?.();
  } catch {
    linked = void 0;
  }
  let wantCloud = false;
  let name2 = typeof prior?.name === "string" && ORCIE_NAME_RE.test(prior.name) ? prior.name : void 0;
  let askedPort;
  if (asking) {
    d.log("A few questions first; after them setup runs on its own.");
    if (mode === "docker" && !d.stack && !linked) {
      wantCloud = await d.confirm("Link this Orcie to your Automapal account when setup finishes, to reach it away from this machine? You approve the link in your browser", false);
    }
    for (let tries = 0; tries < 3 && name2 === void 0; tries++) {
      const n2 = (await d.ask(`Name for this Orcie (3 to 32 characters: a-z, 0-9 and inner -; people you pair with${wantCloud ? " and your cloud address" : ""} see it; Enter for none)`, "")).trim().toLowerCase();
      if (n2 === "") break;
      if (ORCIE_NAME_RE.test(n2)) name2 = n2;
      else d.log("Names are 3 to 32 characters: a-z, 0-9 and inner -.");
    }
    if (wantCloud && name2 === void 0) d.log(`No name: the cloud link is skipped. Link it later with \`${localCmd(d, "connect")}\`.`);
    if (wantCloud && name2 === void 0) wantCloud = false;
    if (flags.port === void 0) {
      const p = Number(await d.ask("Local web port (the interface is only reachable from this machine)", String(d.stack?.port ?? DEFAULT_PORT2)));
      askedPort = p;
    }
    d.log("");
  }
  let checks = await checkPrerequisites(d, mode);
  if (!d.prebuilt) {
    const r = await cloneOffers(d, checks, mode, flags.yes === true);
    if (r !== void 0) return r;
    checks = await checkPrerequisites(d, mode);
  }
  for (const c of checks) d.log(`${c.ok ? "ok     " : c.required ? "MISSING" : "missing"} ${c.name}${c.ok && c.detail ? ` (${c.detail})` : ""}`);
  const blocked = checks.filter((c) => !c.ok && c.required);
  if (blocked.length) {
    d.log("");
    for (const c of blocked) d.log(`${c.name}: ${c.fix}`);
    return 1;
  }
  let vmSize;
  const npmBuild = !(d.prebuilt || d.bundled);
  const step = setupSteps(d, [
    ...mode === "docker" ? [{ key: "engine", text: "Orcie's engine (Docker)" }] : [],
    ...npmBuild ? [{ key: "build", text: "building the server and the web page (about 2 min the first time)" }] : [],
    ...mode === "docker" ? [{ key: "images", text: `the agent, browser and plugins images (about ${d.prebuilt ? 3 : 8} min the first time; kept after that)` }] : [],
    { key: "start", text: "starting Orcie (about 10 s)" },
    ...wantCloud ? [{ key: "cloud", text: "the link to your Automapal account (you approve it in your browser)" }] : [],
    { key: "done", text: "Orcie is ready" }
  ]);
  if (mode === "docker") {
    step("engine");
    const e = await ensureEngine(engineIo(d, flags.yes === true), "setup");
    if (!e.ok) {
      d.log("");
      d.log(e.fix);
      return 1;
    }
    vmSize = e.size;
    await hardenVm(engineIo(d, flags.yes === true), d.root, d.dataDir, { ask: true });
  }
  const before = prior ? await status(d) : void 0;
  const current = before?.running ?? false;
  let port = flags.port ?? prior?.port ?? askedPort ?? d.stack?.port ?? DEFAULT_PORT2;
  if (d.stack && !current && !await d.portFree(d.stack.peerPort)) {
    d.log(`Port ${d.stack.peerPort}, the peer port for stack "${d.stack.name}", is already in use (another stack may hash to the same ports). Use a different stack name.`);
    return 1;
  }
  for (let tries = 0; ; tries++) {
    if (flags.yes && tries > 0) {
      d.log("Run setup with --port=N to choose a free port.");
      return 1;
    }
    if (!flags.yes && tries > 0) port = Number(await d.ask("Local web port (the interface is only reachable from this machine)", String(port)));
    if (!validPort(port)) {
      d.log("Choose a port from 1024 to 65535.");
    } else if (!(current && port === prior?.port) && !await d.portFree(port)) {
      d.log(`Port ${port} is already in use. Choose another.`);
    } else break;
    if (tries >= 4) {
      d.log("No usable port chosen.");
      return 1;
    }
  }
  if (mode === "docker" && d.prebuilt && !d.buildId) {
    d.log(`This Orcie install is damaged: its RELEASE file doesn't name a valid version and commit. ${reinstallLine(d)}`);
    return 1;
  }
  let codexBuilt = false;
  let geminiBuilt = false;
  if (npmBuild) step("build");
  for (const w of !npmBuild ? [] : ["@orcie/contract", "@orcie/relay", "@orcie/web", "@orcie/server", ...mode === "docker" ? ["@orcie/agent"] : []]) {
    const r = await d.run("npm", ["run", "build", "-w", w], { cwd: d.root });
    if (r.code !== 0) {
      d.log(`Build failed for ${w}:
${r.stderr.trim().split("\n").slice(-8).join("\n")}`);
      return 1;
    }
  }
  if (mode === "docker") {
    step("images");
    const built = await buildImages(d, wantedProviderImages(d, prior), prior?.codexImage !== void 0, prior?.geminiImage !== void 0);
    if (!built.agent) return 1;
    codexBuilt = built.codex === true;
    geminiBuilt = built.gemini === true;
  }
  const next = {
    version: 1,
    port,
    mode,
    image: prior?.image ?? DEFAULT_IMAGE,
    model: prior?.model ?? "sonnet",
    ...codexBuilt ? { codexImage: CODEX_IMAGE } : {},
    ...geminiBuilt ? { geminiImage: GEMINI_IMAGE } : {},
    ...mode === "docker" ? { dockerNamespace: prior?.dockerNamespace ?? namespaceFor(d.dataDir) } : {},
    ...name2 ? { name: name2 } : {}
  };
  step("start");
  const otherBuild = d.buildId !== void 0 && before?.build !== d.buildId;
  if (current && (JSON.stringify(next) !== JSON.stringify(prior) || otherBuild)) {
    const why = [
      otherBuild ? `this is a new build (${d.buildId}; running ${before?.build ?? "an unknown build"})` : "",
      next.codexImage !== prior?.codexImage ? next.codexImage ? "OpenAI (Codex) agents are now available" : "OpenAI (Codex) agents are no longer available" : "",
      next.geminiImage !== prior?.geminiImage ? next.geminiImage ? "Gemini agents are now available" : "Gemini agents are no longer available" : "",
      next.port !== prior?.port ? `the port changes to ${next.port}` : "",
      next.mode !== prior?.mode ? `the mode changes to ${next.mode}` : ""
    ].filter(Boolean).join("; ") || "the settings changed";
    d.log(`
Restarting Orcie because ${why}. Any agent turn running now is stopped; the agents and their storage are kept.`);
    const stopped = await down(d, void 0, { restart: true });
    if (stopped !== 0) return stopped;
  }
  writeSettings(d, next);
  const code = await up(d, { fromSetup: true });
  if (code !== 0) return code;
  if (d.serverMode === true) {
    step("done");
    d.log("First-run steps done; the system service takes over next.");
    return 0;
  }
  if (wantCloud && name2) {
    step("cloud");
    let token = "";
    try {
      token = readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
    } catch {
      token = "";
    }
    const linkedCode = await runConnect({
      post: async (path, body) => {
        const r = await d.post(`${url(port)}${path}`, { authorization: `Bearer ${token}` }, body !== void 0 ? { json: body } : {});
        return { status: r?.status ?? 0, json: r?.body };
      },
      ask: async () => void 0,
      log: d.log,
      sleep: d.sleep,
      now: d.now ?? Date.now,
      tty: false,
      enroll: async () => 1
    }, { name: name2, fromSetup: true }).catch(() => 1);
    if (linkedCode !== 0) d.log(`Not linked; Orcie runs on this machine as usual. Link it later with \`${localCmd(d, "connect")}\`.`);
  }
  step("done");
  const link = await signInLink(d);
  d.log(`Orcie is running: ${url(port)}`);
  if (vmSize) d.log(`Docker VM: ${vmSize.cpus} CPUs, ${vmSize.memGiB} GB memory, ${vmSize.diskGiB} GB disk (change it in Settings \u2192 Docker VM).`);
  if (link) d.log(`Sign in with this one-time link (works once, within 10 minutes, on this machine only):
${link}`);
  d.log(`Later: ${["status", "down", "up", "signin"].map((c) => `\`${localCmd(d, c)}\``).join(", ")}.`);
  let cloud;
  try {
    cloud = d.cloudName?.();
  } catch {
    cloud = void 0;
  }
  if (cloud) d.log(`Cloud: linked as ${cloud} (\`${localCmd(d, "status")}\` shows it).`);
  else if (!d.stack) d.log(setupCloudNext(d));
  if (mode === "docker") d.log(SETUP_PROVIDER_NEXT);
  return 0;
}
var setupCloudNext = (d) => `Optional: to reach Orcie away from this machine, link it to your Automapal account with \`${d.prebuilt ? "orcie" : "./orcie"} connect\` (or in Settings \u2192 Connections).`;
async function awaitServer(d, ms = 6e4) {
  const s = readSettings(d);
  if (!s) return false;
  let told = false;
  for (let waited = 0; ; waited += 1e3) {
    if ((await d.get(`${url(s.port)}/api/health`))?.status === 200) return true;
    if (waited >= ms) {
      if (waited >= BUILDING_MAX_MS || !imagesBuilding(d)) return false;
      if (!told) {
        told = true;
        d.log("Orcie is building its agent images before it starts (a new version; this can take several minutes). Waiting...");
      }
    }
    await d.sleep(1e3);
  }
}
async function waitCommand(d, args) {
  const s = readSettings(d);
  if (!s) {
    d.log("Not set up yet. Run `orcie setup` first.");
    return 1;
  }
  const t = args.find((a) => a.startsWith("--timeout="));
  const secs2 = t ? Number(t.slice(10)) : 60;
  if (!Number.isInteger(secs2) || secs2 < 1 || secs2 > 600) {
    d.log("--timeout must be 1 to 600 seconds.");
    return 1;
  }
  if (!await awaitServer(d, secs2 * 1e3)) {
    d.log(`Orcie did not answer within ${secs2} seconds. See why with: journalctl -u orcie.service -n 50 --no-pager`);
    return 1;
  }
  d.log(`Orcie is running: ${url(s.port)}`);
  return 0;
}
async function signInLink(d) {
  const s = readSettings(d);
  if (!s) return void 0;
  let token = "";
  try {
    token = readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
  } catch {
    return void 0;
  }
  const r = await d.post(`${url(s.port)}/api/local-signin/new`, { authorization: `Bearer ${token}` });
  const link = r?.status === 200 ? r.body.link : void 0;
  return typeof link === "string" ? link : void 0;
}
async function imagesCommand(d, args) {
  const sub = args.find((a) => !a.startsWith("--"));
  const keep = new Set(Object.values(imagesFor(d.buildId)));
  const ls = await d.run("docker", ["image", "ls", "--format", "{{.Repository}}:{{.Tag}}"]);
  if (ls.code !== 0) {
    d.log("Docker isn't reachable.");
    return 1;
  }
  const ours = ls.stdout.split("\n").map((x) => x.trim()).filter((x) => /^orcie-(agent|agent-codex|agent-gemini|browser|connectors):[A-Za-z0-9_.-]+$/.test(x));
  if (sub === "list" || sub === void 0) {
    for (const i of ours) d.log(`${keep.has(i) ? "this build " : "other      "} ${i}`);
    if (!ours.length) d.log("No Orcie images.");
    return 0;
  }
  if (sub !== "prune") {
    d.log("Usage: images [list] | images prune");
    return 1;
  }
  const others = ours.filter((i) => !keep.has(i));
  if (!others.length) {
    d.log("Nothing to remove: only this build's images are here.");
    return 0;
  }
  if (!await d.confirm(`Remove ${others.length} Orcie image tag(s) of other builds? Images a container still uses are kept.`, false)) {
    d.log("Nothing changed.");
    return 0;
  }
  let removed = 0;
  for (const i of others) {
    const r = await d.run("docker", ["image", "rm", i]);
    if (r.code === 0) {
      removed++;
      d.log(`removed  ${i}`);
    } else d.log(`kept     ${i} (in use by a container, or Docker refused)`);
  }
  d.log(`${removed} removed, ${others.length - removed} kept.`);
  return 0;
}
var DATA_MARKERS = ["orcie.db", "service-token"];
var within = (child, parent) => {
  const r = relative(parent, child);
  return r === "" || !r.startsWith("..") && !isAbsolute(r);
};
var real = (p) => {
  try {
    return realpathSync3(p);
  } catch {
    return resolve(p);
  }
};
function dataFolderRefusal(dataDir2, o) {
  const p = real(dataDir2), home = real(o.home), root2 = real(o.root);
  if (p === "/" || p === resolve("/")) return "it is the root of the disk";
  if (within(home, p)) return p === home ? "it is your home folder" : "it holds your home folder";
  if (within(root2, p)) return "it holds this Orcie install";
  if (!DATA_MARKERS.some((f) => existsSync6(join7(p, f)))) return `it has none of Orcie's files (${DATA_MARKERS.join(", ")})`;
  return void 0;
}
async function uninstall(d, o = {}) {
  if (!d.interactive) {
    d.log("orcie uninstall asks before every step, so it only runs in a terminal. Nothing changed.");
    return 1;
  }
  const s = readSettings(d);
  const done = [];
  const kept = [];
  d.log("This removes Orcie from this machine, one step at a time. Each step asks first; answer no to keep that part.");
  d.log(`  install: ${d.root}`);
  d.log(`  data folder: ${d.dataDir}${s ? ` (port ${s.port})` : ""}`);
  if (await d.confirm("1/4 Stop Orcie and remove this install's agent containers, with their networks and volumes? Other Orcie installs and other containers are not touched.", false)) {
    await down(d).catch(() => 1);
    const r = await d.runtime.removeWorkspace?.().catch(() => void 0);
    const legacy = await d.runtime.removeLegacy?.(d.workspaceId, d.dataDir).catch(() => void 0);
    for (const l of legacy?.left ?? []) d.log(`  left ${l.name} in place: ${l.reason}`);
    if (await unloadShared(engineIo(d, false), d.dataDir) === "unloaded") done.push("the browser's profile removed from your Colima VM");
    done.push(`${r ? `server stopped; ${r.containers} container(s), ${r.networks} network(s), ${r.volumes} volume(s) removed${r.left ? ` (${r.left.join(", ")} left: Docker didn't remove them)` : ""}` : "server stopped"}${legacy?.removed.length ? `; ${legacy.removed.length} older container(s) removed` : ""}`);
  } else kept.push("the server and its containers");
  const pid = readPid(d);
  const running = pid !== void 0 && d.alive(pid) || s !== void 0 && (await d.get(`http://127.0.0.1:${s.port}/api/health`))?.status === 200;
  const ls = await d.run("docker", ["image", "ls", "--format", "{{.Repository}}:{{.Tag}}	{{.Size}}"]);
  const images = ls.code === 0 ? ls.stdout.split("\n").map((x) => x.trim().split("	")).filter(([n2]) => /^orcie-(agent|agent-codex|agent-gemini|browser|connectors):[A-Za-z0-9_.-]+$/.test(n2 ?? "")) : [];
  if (images.length) {
    d.log("2/4 Orcie images on this machine:");
    for (const [n2, size] of images) {
      const b = await imageBuild(d, n2);
      d.log(`  ${n2}  ${size ?? ""}  ${b === void 0 ? "build unknown" : b === d.buildId ? `this install (${b})` : `other build (${b})`}`);
    }
    if (await d.confirm(`2/4 Remove all ${images.length} Orcie image(s) above, other builds' included? Docker keeps any image a container still uses; another install rebuilds what it needs on its next up.`, false)) {
      let removed = 0;
      for (const [n2] of images) if ((await d.run("docker", ["image", "rm", n2])).code === 0) removed++;
      else d.log(`  kept ${n2} (in use, or Docker refused)`);
      done.push(`${removed} image(s) removed`);
      if (removed < images.length) kept.push(`${images.length - removed} image(s) still in use`);
    } else kept.push("the images");
  } else d.log(ls.code === 0 ? "2/4 No Orcie images here." : "2/4 Docker isn't reachable, so images are left as they are.");
  if (existsSync6(d.dataDir)) {
    const refusal = dataFolderRefusal(d.dataDir, { home: d.home ?? homedir(), root: d.root });
    const target = real(d.dataDir);
    const link = lstatSync2(d.dataDir).isSymbolicLink();
    if (refusal) {
      d.log(`3/4 Not offered: ${d.dataDir} won't be deleted, because ${refusal}. Delete Orcie's files there yourself if you mean to.`);
      kept.push(`the data folder (${d.dataDir})`);
    } else if (running) {
      d.log(`3/4 Skipped: Orcie is still running${s ? ` (something answers on port ${s.port})` : ""}, so its data folder stays. Stop it (step 1) first.`);
      kept.push("the data folder");
    } else {
      d.log(`3/4 The data folder ${target}${link ? ` (linked from ${d.dataDir})` : ""} holds every conversation, the agents' files and memory, your AI sign-ins and two-step sign-in. Deleting it can't be undone.`);
      const name2 = basename(target);
      const typed = (await d.ask(`    To delete it, type its name (${name2}); anything else keeps it`, "")).trim();
      if (typed === name2) {
        rmSync5(target, { recursive: true, force: true });
        if (link) rmSync5(d.dataDir, { force: true });
        done.push(`data folder deleted (${target}${link ? `, and the link ${d.dataDir}` : ""})`);
      } else {
        kept.push(`the data folder (${target})`);
        d.log("    Kept.");
      }
    }
  }
  if (o.keyPath && existsSync6(o.keyPath)) {
    d.log(`4/4 Kept the server key: ${o.keyPath}. Every Orcie on this machine shares it (a clone, a second install, a test stack),`);
    d.log("    and deleting it would sign each of them out of two-step sign-in (orcie 2fa-reset). If no other Orcie is left here,");
    d.log("    you can delete that file yourself.");
    kept.push(`the server key (${o.keyPath})`);
  }
  d.log("");
  d.log(done.length ? `Removed: ${done.join("; ")}.` : "Nothing was removed.");
  if (kept.length) d.log(`Kept: ${kept.join("; ")}.`);
  d.log(d.prebuilt ? "To remove the orcie command itself: brew uninstall --cask automapal/tap/orcie" : `To remove the orcie command itself, delete this folder: ${d.root}`);
  return 0;
}
async function reset(d, r, o = {}) {
  const s = readSettings(d);
  const own = d.stack !== void 0;
  if (own) d.log(`orcie reset --stack=${d.stack.name} removes only the "${d.stack.name}" stack: its agents, containers, vault and data folder. The main Orcie, the images and the Docker VM stay.`);
  else d.log("orcie reset removes this Orcie from this machine completely, so you can install it again from the start:");
  if (!own) {
    d.log("  - every agent, with its container, files and memory, and every conversation");
    d.log("  - the vault (passwords), your AI sign-ins, two-step sign-in and every browser sign-in");
    d.log("  - its cloud name and registration (the name is released), and the login item");
    d.log(`  - Orcie's images, the server key${d.prebuilt ? `, and Orcie's Docker VM (Colima profile "orcie")` : ""}`);
  }
  d.log(`  data folder: ${d.dataDir}${s ? ` (port ${s.port})` : ""}`);
  const refusal = existsSync6(d.dataDir) ? dataFolderRefusal(d.dataDir, { home: d.home ?? homedir(), root: d.root }) : void 0;
  if (refusal) {
    d.log(`Not resetting: ${d.dataDir} won't be deleted, because ${refusal}. Nothing changed.`);
    return 1;
  }
  if (!o.yes) {
    if (!d.interactive) {
      d.log("orcie reset asks you to type `reset` first, so it only runs in a terminal (or with --yes). Nothing changed.");
      return 1;
    }
    const typed = (await d.ask("This can't be undone. Type reset to go on; anything else stops", "")).trim();
    if (typed !== "reset") {
      d.log("Stopped. Nothing changed.");
      return 1;
    }
  }
  const done = [];
  if (!own) await r.autostartOff().catch(() => void 0);
  await down(d).catch(() => 1);
  const pid = readPid(d);
  if (pid !== void 0 && d.alive(pid) || s !== void 0 && (await d.get(`http://127.0.0.1:${s.port}/api/health`))?.status === 200) {
    d.log(`Orcie is still running${s ? ` on port ${s.port}` : ""}, so nothing was removed (the login item was turned off; orcie autostart on turns it back on). Stop it, then run orcie reset again.`);
    return 1;
  }
  const cloud = existsSync6(d.dataDir) ? await r.deregister().catch((e) => ({ retry: String(e) })) : "none";
  if (typeof cloud === "object") {
    if (!o.offline) {
      d.log(`The cloud didn't confirm the release of this Orcie's name (${cloud.retry}). The server was stopped (and the login item turned off) and nothing was removed:`);
      d.log("run orcie reset again when this machine is online. Or run orcie reset --offline to delete everything anyway; the name is then NOT released.");
      return 1;
    }
    done.push("cloud not reached (--offline): the name was NOT released; it stays linked to this old Orcie until you unlink it on your account page");
  } else if (cloud !== "none") done.push(cloud === "deleted" ? "cloud name released" : "the cloud had no record of it");
  const ws = await d.runtime.removeWorkspace?.().catch(() => void 0);
  await unloadShared(engineIo(d, false), d.dataDir).catch(() => "failed");
  await d.runtime.removeLegacy?.(d.workspaceId, d.dataDir).catch(() => void 0);
  done.unshift(ws ? `server stopped; ${ws.containers} container(s), ${ws.networks} network(s), ${ws.volumes} volume(s) removed${ws.left ? ` (${ws.left.join(", ")} left: Docker didn't remove them)` : ""}` : "server stopped");
  const ls = own ? { code: 1, stdout: "", stderr: "" } : await d.run("docker", ["image", "ls", "--format", "{{.Repository}}:{{.Tag}}"]);
  const images = ls.code === 0 ? ls.stdout.split("\n").map((x) => x.trim()).filter((n2) => /^orcie-(agent|agent-codex|agent-gemini|browser|connectors)[^\s]*:/.test(n2)) : [];
  let removed = 0;
  for (const n2 of images) if ((await d.run("docker", ["image", "rm", n2])).code === 0) removed++;
  if (images.length) done.push(`${removed} of ${images.length} image(s) removed`);
  if (existsSync6(d.dataDir)) {
    const target = real(d.dataDir);
    const link = lstatSync2(d.dataDir).isSymbolicLink();
    rmSync5(target, { recursive: true, force: true });
    if (link) rmSync5(d.dataDir, { force: true });
    done.push("data folder deleted (agents, conversations, vault, sign-ins, two-step)");
  }
  if (!own && r.keyPath && existsSync6(r.keyPath)) {
    rmSync5(r.keyPath, { force: true });
    done.push("server key deleted");
  }
  if (d.prebuilt && !own) {
    const vm = await r.deleteVm().catch(() => "failed");
    if (vm === "deleted") done.push("Orcie's Docker VM deleted");
    else if (vm === "failed") done.push("Orcie's Docker VM could not be deleted (run: colima delete orcie)");
  }
  d.log("");
  d.log(`Reset: ${done.join("; ")}.`);
  d.log(own ? `To start again: orcie setup --stack=${d.stack.name}` : "To start again: orcie setup");
  return 0;
}
async function providerCommand(d, args) {
  const [sub, name2] = args.filter((a) => !a.startsWith("--"));
  if (sub === "list" || sub === void 0) {
    const have = d.credentials.list("provider");
    d.log(have.length ? `Signed in: ${have.join(", ")}` : "No provider is signed in.");
    return 0;
  }
  if (name2 === "openai") {
    if (sub === "signin") {
      if (!d.signInOpenAI) {
        d.log("OpenAI sign-in is not available here.");
        return 1;
      }
      try {
        await d.signInOpenAI(args.includes("--browser"));
      } catch (e) {
        d.log(`Sign-in failed: ${e instanceof Error ? e.message : "unknown error"}`);
        return 1;
      }
      d.log("OpenAI is signed in. Agents can use it once setup has built the Codex image.");
      return 0;
    }
    if (sub === "remove") {
      if (!await d.confirm("Sign out of ChatGPT? Agents on OpenAI will stop answering until you sign in again.", false)) {
        d.log("Nothing changed.");
        return 0;
      }
      d.credentials.remove("provider", "openai");
      d.log("Removed.");
      return 0;
    }
  }
  if (name2 === "gemini") {
    if (sub === "signin") {
      if (!d.signInGemini) {
        d.log("Gemini sign-in is not available here.");
        return 1;
      }
      try {
        await d.signInGemini();
      } catch (e) {
        d.log(`Sign-in failed: ${e instanceof Error ? e.message : "unknown error"}`);
        return 1;
      }
      d.log("Gemini is signed in with your Google account. Agents can use it once setup has built the Gemini image.");
      return 0;
    }
    if (sub === "remove") {
      if (!await d.confirm("Sign out of Google for Gemini? Agents on Gemini will stop answering until you sign in again.", false)) {
        d.log("Nothing changed.");
        return 0;
      }
      d.credentials.remove("provider", "gemini");
      d.log("Removed.");
      return 0;
    }
  }
  if (name2 === "openrouter") {
    if (sub === "signin") {
      if (!d.signInOpenRouter) {
        d.log("OpenRouter sign-in is not available here.");
        return 1;
      }
      try {
        await d.signInOpenRouter();
      } catch (e) {
        d.log(`Sign-in failed: ${e instanceof Error ? e.message : "unknown error"}`);
        return 1;
      }
      d.log("OpenRouter is signed in. Agents can use it now (they run Claude Code in the Claude image).");
      return 0;
    }
    if (sub === "remove") {
      if (!await d.confirm("Remove the OpenRouter key? Agents on OpenRouter will stop answering until you add one again.", false)) {
        d.log("Nothing changed.");
        return 0;
      }
      d.credentials.remove("provider", "openrouter");
      d.log("Removed.");
      return 0;
    }
  }
  if (name2 === "deepseek") {
    if (sub === "signin") {
      if (!d.signInDeepSeek) {
        d.log("DeepSeek sign-in is not available here.");
        return 1;
      }
      try {
        await d.signInDeepSeek();
      } catch (e) {
        d.log(`Sign-in failed: ${e instanceof Error ? e.message : "unknown error"}`);
        return 1;
      }
      d.log("DeepSeek is signed in. Agents can use it now (they run Claude Code in the Claude image).");
      return 0;
    }
    if (sub === "remove") {
      if (!await d.confirm("Remove the DeepSeek key? Agents on DeepSeek will stop answering until you add one again.", false)) {
        d.log("Nothing changed.");
        return 0;
      }
      d.credentials.remove("provider", "deepseek");
      d.log("Removed.");
      return 0;
    }
  }
  if (name2 !== "claude" && name2 !== "openai" && name2 !== "gemini") {
    d.log("Known providers: claude, openai, gemini, openrouter, deepseek.");
    return 1;
  }
  if (sub === "signin") {
    try {
      await d.signInClaude(args.includes("--paste"));
    } catch (e) {
      d.log(`Sign-in failed: ${e instanceof Error ? e.message : "unknown error"}`);
      return 1;
    }
    d.log("Claude is signed in.");
    return 0;
  }
  if (sub === "remove") {
    if (!await d.confirm("Remove the Claude login? Agents on Claude will stop answering until you sign in again.", false)) {
      d.log("Nothing changed.");
      return 0;
    }
    d.credentials.remove("provider", "claude");
    d.log("Removed.");
    return 0;
  }
  d.log("Usage: provider list | provider signin claude [--paste] | provider signin openai | provider signin gemini | provider signin openrouter | provider signin deepseek | provider remove claude|openai|gemini|openrouter|deepseek");
  return 1;
}
var PUBLIC_HOST_PATTERN = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
async function publicCommand(d, args) {
  const s = readSettings(d);
  if (!s) {
    d.log("Not set up yet. Run `orcie setup` first.");
    return 1;
  }
  const sub = args[0] ?? "status";
  if (sub === "tailscale") return tailscaleCommand(d, s, args.slice(1));
  switch (sub) {
    case "on": {
      const host = (args[1] ?? "").toLowerCase();
      if (!PUBLIC_HOST_PATTERN.test(host)) {
        d.log("Usage: orcie public on <name> [--port=N], with one DNS name such as app.example.com.");
        return 1;
      }
      const pf = args.find((a) => a.startsWith("--port="));
      const port = pf ? Number(pf.slice(7)) : s.port + 1;
      if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === s.port) {
        d.log("--port must be 1024 to 65535 and not Orcie's own port.");
        return 1;
      }
      writeSettings(d, { ...s, publicHost: host, publicPort: port });
      d.log(`Public address set: https://${host}, served on 127.0.0.1:${port} for the tunnel (point it there and nowhere else).`);
      d.log("Two-step sign-in is required there: set it up on this computer's page first. Run `orcie restart` to apply it.");
      return 0;
    }
    case "off": {
      const { publicHost: _h, publicPort: _p, ...rest2 } = s;
      writeSettings(d, rest2);
      d.log(s.publicHost ? "Public address removed. Run `orcie restart` to close it." : "The public address was not on.");
      return 0;
    }
    case "status":
      d.log(s.publicHost ? `Public address: https://${s.publicHost} (tunnel target 127.0.0.1:${s.publicPort}).` : "Public address: off. `orcie public on <name>` turns it on.");
      return 0;
    case "link": {
      if (!s.publicHost) {
        d.log("The public address is off.");
        return 1;
      }
      let token = "";
      try {
        token = readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
      } catch {
        d.log("No service token: is Orcie set up here?");
        return 1;
      }
      const r = await d.post(`${url(s.port)}/api/local-signin/new?public=1`, { authorization: `Bearer ${token}` });
      const link = r?.status === 200 ? r.body.link : void 0;
      if (typeof link !== "string") {
        d.log(r?.status === 409 ? "The running server has no public address yet: run `orcie restart`." : "Could not get a link: is Orcie running? (`orcie up`)");
        return 1;
      }
      d.log(`One-time link for the public address (10 minutes, works once; your two-step code is asked next):
${link}`);
      return 0;
    }
    default:
      d.log("Usage: orcie public on <name> [--port=N] | off | status | link, or orcie public tailscale on [--port=N] | off | status | link");
      return 1;
  }
}
var TAILSCALE_DEFAULT_PORT = 7797;
var TS_DENIED = /access denied|permission denied|--operator|run.*sudo|must be root/i;
var tsText = (r) => `${r.stderr}
${r.stdout}`.split("\n").map((l) => l.trim()).filter((l) => l !== "" && !/^Warning: client version /i.test(l)).join("\n");
async function tsCall(d, bin, args, change) {
  if (args.includes("funnel")) throw new Error("orcie never runs tailscale funnel");
  const r = await d.run(bin, args, { timeoutMs: 15e3 });
  if (r.code === 0 || !change || !TS_DENIED.test(tsText(r))) return r;
  d.log(`Tailscale needs administrator rights for this step: running \`sudo tailscale ${args.join(" ")}\`.`);
  return d.run("sudo", [bin, ...args], { inherit: true, timeoutMs: 12e4 });
}
var tsJson = (r) => {
  if (r.code !== 0) return void 0;
  try {
    const v = JSON.parse(r.stdout.trim() === "" ? "{}" : r.stdout);
    return v && typeof v === "object" && !Array.isArray(v) ? v : void 0;
  } catch {
    return void 0;
  }
};
function tsBusy(status2, name2, port) {
  const web = status2["Web"] ?? {};
  const here = web[`${name2}:443`]?.Handlers;
  if (here && Object.values(here).some((h) => proxyPort(h?.Proxy) !== port)) return true;
  const tcp = (status2["TCP"] ?? {})["443"];
  return tcp?.TCPForward !== void 0;
}
async function tailscaleCommand(d, s, args) {
  const sub = args[0] ?? "status";
  const bin = (d.tailscaleBin ?? findTailscale)();
  switch (sub) {
    case "on": {
      if (!bin) {
        d.log("tailscale_missing: the Tailscale CLI isn't installed here (https://tailscale.com/download).");
        return 1;
      }
      const self = tsJson(await d.run(bin, ["status", "--json"], { timeoutMs: 15e3 }));
      if (!self || self["BackendState"] !== "Running") {
        d.log("tailscale_logged_out: Tailscale isn't running or signed in on this machine. Run `tailscale up`, then try again.");
        return 1;
      }
      const name2 = String(self["Self"]?.DNSName ?? "").replace(/\.$/, "").toLowerCase();
      if (!TAILSCALE_NAME_RE.test(name2)) {
        d.log("tailscale_no_name: this machine has no tailnet name; turn on MagicDNS in the Tailscale admin console.");
        return 1;
      }
      const pf = args.find((a) => a.startsWith("--port="));
      let port = pf ? Number(pf.slice(7)) : s.tailscalePort ?? 0;
      if (!pf && !port) {
        for (let p = TAILSCALE_DEFAULT_PORT; p < TAILSCALE_DEFAULT_PORT + 20; p++) if (await d.portFree(p)) {
          port = p;
          break;
        }
      }
      if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === s.port || port === s.publicPort || port === s.lanPort) {
        d.log(pf ? "--port must be 1024 to 65535 and not one of Orcie's own ports." : `No free port from ${TAILSCALE_DEFAULT_PORT} to ${TAILSCALE_DEFAULT_PORT + 19}: pass --port=N.`);
        return 1;
      }
      const serve = tsJson(await d.run(bin, ["serve", "status", "--json"], { timeoutMs: 15e3 }));
      if (!serve) {
        d.log("tailscale_status_unknown: could not read `tailscale serve status`; nothing was changed.");
        return 1;
      }
      const allow = serve["AllowFunnel"] ?? {};
      if (allow[`${name2}:443`] === true || funnelReaches(serve, port)) {
        d.log("tailscale_funnel_on: Tailscale Funnel is on for this address, which would put Orcie on the public internet. Turn it off (`tailscale funnel --https=443 off`), then try again. Nothing was changed.");
        return 1;
      }
      if (tsBusy(serve, name2, port)) {
        d.log(`tailscale_port_busy: \`tailscale serve\` already serves something else on https://${name2}. Remove it first (\`tailscale serve status\`). Nothing was changed.`);
        return 1;
      }
      if (!pointsHere(serve, name2, port)) {
        const r = await tsCall(d, bin, ["serve", "--bg", "--https=443", `http://127.0.0.1:${port}`], true);
        const after = tsJson(await d.run(bin, ["serve", "status", "--json"], { timeoutMs: 15e3 }));
        if (!after || !pointsHere(after, name2, port) || funnelReaches(after, port)) {
          const link = /https:\/\/login\.tailscale\.com\/f\/serve\?[A-Za-z0-9=&._~%-]+/.exec(tsText(r))?.[0];
          if (/serve is not enabled on your tailnet/i.test(tsText(r))) {
            d.log(`tailscale_serve_disabled: Serve is not enabled on your tailnet. ${link ? `Enable it here: ${link}` : "Enable it in the Tailscale admin console (Settings, Serve)."}
Then run \`orcie public tailscale on\` again. Nothing was saved.`);
            return 1;
          }
          const why = tsText(r) || (r.code === 124 ? "it did not finish within 15 seconds" : `exit code ${r.code}`);
          d.log(`Tailscale did not set up serve for Orcie (exit ${r.code}): ${why}
Nothing was saved.`);
          return 1;
        }
      }
      writeSettings(d, { ...s, tailscalePort: port, tailscaleName: name2 });
      d.log(`Tailscale access set: https://${name2}, served by \`tailscale serve\` (inside your tailnet only, never Funnel) to 127.0.0.1:${port}.`);
      await applyListener(d, s, "tailscale", { port, name: name2 });
      d.log("Next, `orcie public tailscale link` for a sign-in link. Two-step sign-in is required there.");
      return 0;
    }
    case "off": {
      if (!s.tailscalePort) {
        d.log("Tailscale access was not on.");
        return 0;
      }
      const { tailscalePort: _p, tailscaleName: _n, ...rest2 } = s;
      writeSettings(d, rest2);
      const r = bin ? await tsCall(d, bin, ["serve", "--https=443", "off"], true) : void 0;
      d.log(r?.code === 0 ? "Tailscale access removed and its serve entry deleted." : "Tailscale access removed from Orcie, but the serve entry could not be deleted: run `tailscale serve --https=443 off`.");
      await applyListener(d, s, "tailscale", null);
      return 0;
    }
    case "status": {
      if (!s.tailscalePort || !s.tailscaleName) {
        d.log("Tailscale access: off. `orcie public tailscale on` turns it on.");
        return 0;
      }
      const serve = bin ? tsJson(await d.run(bin, ["serve", "status", "--json"], { timeoutMs: 15e3 })) : void 0;
      d.log(`Tailscale access: on, https://${s.tailscaleName} -> 127.0.0.1:${s.tailscalePort}.`);
      if (!serve) d.log("Could not read `tailscale serve status`: the listener refuses requests until it can (tailscale_status_unknown).");
      else {
        if (funnelReaches(serve, s.tailscalePort)) d.log("Funnel is on for it: the listener refuses every request (tailscale_funnel_on) until Funnel is off.");
        if (!pointsHere(serve, s.tailscaleName, s.tailscalePort)) d.log("`tailscale serve` no longer points at Orcie: run `orcie public tailscale on` again.");
      }
      let token = "";
      try {
        token = readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
      } catch {
      }
      const v = token ? await d.get(`${url(s.port)}/api/tailscale`, { authorization: `Bearer ${token}` }) : void 0;
      const until = v?.status === 200 ? v.body.lockedUntil : void 0;
      if (typeof until === "string") d.log(`Sign-in over Tailscale is locked until ${until} after too many failed attempts. This computer and your cloud address still work.`);
      return 0;
    }
    case "link": {
      if (!s.tailscalePort) {
        d.log("Tailscale access is off.");
        return 1;
      }
      let token = "";
      try {
        token = readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
      } catch {
        d.log("No service token: is Orcie set up here?");
        return 1;
      }
      const r = await d.post(`${url(s.port)}/api/local-signin/new?tailscale=1`, { authorization: `Bearer ${token}` });
      const link = r?.status === 200 ? r.body.link : void 0;
      if (typeof link !== "string") {
        d.log(r?.status === 409 ? "The running Orcie has no Tailscale address open: run `orcie public tailscale on` again." : r?.status === 429 ? "Sign-in over Tailscale is locked after too many failed attempts: see `orcie public tailscale status`." : "Could not get a link: is Orcie running? (`orcie up`)");
        return 1;
      }
      d.log(`One-time link for your tailnet address (10 minutes, works once, only there; your two-step code is asked next):
${link}`);
      return 0;
    }
    default:
      d.log("Usage: orcie public tailscale on [--port=N] | off | status | link");
      return 1;
  }
}
async function ownerPasswordCommand(d, args) {
  const s = readSettings(d);
  if (!s) {
    d.log("Not set up yet. Run `orcie setup` first.");
    return 1;
  }
  if ((args[0] ?? "") !== "reset") {
    d.log("Usage: orcie owner-password reset");
    return 1;
  }
  let token = "";
  try {
    token = readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
  } catch {
    d.log("No service token: is Orcie set up here?");
    return 1;
  }
  const r = await d.post(`${url(s.port)}/api/owner/password/reset`, { authorization: `Bearer ${token}` });
  if (r?.status !== 200) {
    d.log("Could not reset: is Orcie running? (`orcie up`)");
    return 1;
  }
  const removed = r.body.removed === true;
  d.log(removed ? "The owner's password and login name are removed and every owner session is signed out. Sign in with Google or `orcie signin`, then set a new password in Settings." : "No owner password was set. Every owner session is signed out.");
  return 0;
}
async function applyListener(d, s, what, want) {
  const readToken = () => {
    try {
      return readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
    } catch {
      return "";
    }
  };
  const post = async (token) => token ? await d.post(`${url(s.port)}/api/listeners`, { authorization: `Bearer ${token}` }, { json: { [what]: want } }) : void 0;
  let r = await post(readToken());
  if (!r && d.serverMode === true && !existsSync6(stoppedMark(d)) && await awaitServer(d)) r = await post(readToken());
  if (!r) {
    d.log("Orcie isn't running: it applies this at the next start (`orcie up`).");
    return;
  }
  if (r.status === 200 && what === "lan" && want && r.body?.lan?.noLanInterface === true) return "no_lan";
  if (r.status === 200) {
    d.log(want ? "Applied now: the running Orcie opened it (no restart needed)." : "Applied now: the running Orcie closed it and signed out its sessions there (no restart needed).");
    return;
  }
  if (r.status === 409) {
    const why = String((r.body?.failed ?? {})[what] ?? "unknown error");
    d.log(`The running Orcie could not open it (${why}). The setting is saved: fix that, then run \`orcie restart\`.`);
    return;
  }
  d.log("This Orcie is older than this command: run `orcie restart` to apply it.");
}
async function lanTlsState(d, s) {
  let token = "";
  try {
    token = readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
  } catch {
    return void 0;
  }
  const r = await d.post(`${url(s.port)}/api/local-signin/new?lan-tls=1`, { authorization: `Bearer ${token}` });
  return r?.status === 200 ? r.body : void 0;
}
async function ensureLanTls(d, o = {}) {
  const s = readSettings(d);
  if (!s?.lanPort) return false;
  for (let waited = 0; ; waited += 3) {
    const st = await lanTlsState(d, s);
    if (st?.https) {
      d.log(`HTTPS is ready on the home network: https://${st.tls.name ?? "your name"}:${st.port ?? s.lanPort}`);
      return true;
    }
    if (st?.tls.state === "queued") {
      const t = st.tls.readyBy !== void 0 ? new Date(st.tls.readyBy * 1e3).toISOString().replace("T", " ").slice(0, 16) + " UTC" : "soon";
      d.log(`Your HTTPS name is queued; it's ready by ${t}; the http link works meanwhile.`);
      return false;
    }
    if (st?.tls.state === "active" && waited < (o.timeoutS ?? 90)) {
      await d.sleep(3e3);
      continue;
    }
    if (st?.tls.state === "error" || st?.tls.state === "waiting") {
      d.log(`HTTPS for the home network isn't ready (${st.tls.error ?? st.tls.state}); the http link works meanwhile, and it retries by itself. \`orcie lan status\` shows when it is.`);
      return false;
    }
    if (st?.tls.state === "none" && (st.linked === false || st.linked === void 0 && waited >= (o.timeoutS ?? 90))) {
      if (!o.quietUnlinked) d.log("HTTPS for the home network needs this server linked to the Automapal cloud (`sudo orcie connect`); the http link works meanwhile.");
      return false;
    }
    if (waited >= (o.timeoutS ?? 90)) {
      d.log("HTTPS for the home network isn't ready yet; the http link works meanwhile, and it goes on in the background. `orcie lan status` shows when it is.");
      return false;
    }
    await d.sleep(3e3);
  }
}
var LAN_DEFAULT_PORT = 7787;
async function lanCommand(d, args) {
  const s = readSettings(d);
  if (!s) {
    d.log("Not set up yet. Run `orcie setup` first.");
    return 1;
  }
  const sub = args[0] ?? "status";
  switch (sub) {
    case "on": {
      const pf = args.find((a) => a.startsWith("--port="));
      let port = pf ? Number(pf.slice(7)) : s.lanPort ?? 0;
      if (!pf && !port) {
        for (let p = LAN_DEFAULT_PORT; p < LAN_DEFAULT_PORT + 20; p++) if (await d.portFree(p)) {
          port = p;
          break;
        }
      }
      if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === s.port || port === s.publicPort) {
        d.log(pf ? "--port must be 1024 to 65535 and not one of Orcie's own ports." : `No free port from ${LAN_DEFAULT_PORT} to ${LAN_DEFAULT_PORT + 19}: pass --port=N.`);
        return 1;
      }
      writeSettings(d, { ...s, lanPort: port });
      const said = [];
      if (await applyListener({ ...d, log: (l) => said.push(l) }, s, "lan", { port }) === "no_lan") {
        d.log(`Home-network access is saved on port ${port}, but nothing is open on it: this machine has no home-network interface.`);
        if (!args.includes("--wait")) d.log("`orcie lan link` says how to open Orcie instead.");
        return 0;
      }
      d.log(`Home-network access set on port ${port}.`);
      for (const l of said) d.log(l);
      let tok = "";
      try {
        tok = readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
      } catch {
      }
      const st = tok ? await d.post(`${url(s.port)}/api/2fa/local-status`, { authorization: `Bearer ${tok}` }) : void 0;
      const enrolled = st?.status === 200 ? st.body.enrolled : void 0;
      d.log("It is plain http: anyone on your network can read what you see and type there, so passwords, tokens and owner-power actions are refused over it. Owners only.");
      if (args.includes("--wait") && await ensureLanTls(d, { quietUnlinked: true })) {
        d.log("Next, `orcie lan link` for an encrypted sign-in link.");
        return 0;
      }
      if (args.includes("--wait")) return 0;
      void enrolled;
      d.log("Next, `orcie lan link` for a sign-in link.");
      return 0;
    }
    case "off": {
      const { lanPort: _l, ...rest2 } = s;
      writeSettings(d, rest2);
      if (!s.lanPort) {
        d.log("Home-network access was not on.");
        return 0;
      }
      d.log("Home-network access removed.");
      await applyListener(d, s, "lan", null);
      return 0;
    }
    case "status": {
      if (!s.lanPort) {
        d.log("Home-network access: off. `orcie lan on` turns it on.");
        return 0;
      }
      let token = "";
      try {
        token = readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
      } catch {
      }
      d.log(`Home-network access: on, port ${s.lanPort}. See Settings -> Connections for the addresses.`);
      void token;
      const st = await lanTlsState(d, s);
      if (st?.https) d.log(`HTTPS: on, https://${st.tls.name}:${st.port ?? s.lanPort} (certificate until ${st.tls.notAfter ?? "?"}).`);
      else if (st) d.log(st.tls.state === "queued" ? "HTTPS: your name is queued; the http link works meanwhile." : st.tls.state === "none" ? "HTTPS: not yet (link this server with `sudo orcie connect` first)." : `HTTPS: not ready (${st.tls.error ?? st.tls.state}).`);
      return 0;
    }
    case "link": {
      if (!s.lanPort) {
        d.log("Home-network access is off.");
        return 1;
      }
      let token = "";
      try {
        token = readFileSync5(join7(d.dataDir, "service-token"), "utf8").trim();
      } catch {
        d.log("No service token: is Orcie set up here?");
        return 1;
      }
      const r = await d.post(`${url(s.port)}/api/local-signin/new?lan=1`, { authorization: `Bearer ${token}` });
      const link = r?.status === 200 ? r.body.link : void 0;
      const twofa = r?.status === 200 ? r.body.twofa : void 0;
      if (typeof link !== "string" && r?.status === 409 && r.body?.code === "no_lan_interface") {
        const cloudAt = r.body.cloud;
        d.log(NO_LAN_INTERFACE + (cloudAt ? ` Open Orcie at ${cloudAt} instead (you sign in with your Automapal account).` : ` On this machine, \`sudo orcie signin\` gives a sign-in link.`));
        if (cloudAt && args.includes("--url")) d.log(cloudAt);
        return cloudAt && args.includes("--url") ? 2 : 1;
      }
      if (typeof link !== "string") {
        d.log(r?.status === 409 ? "The running Orcie has no home-network address open: run `orcie lan on` again, and check you are on a private network." : "Could not get a link: is Orcie running? (`orcie up`)");
        return 1;
      }
      const https = r?.status === 200 && r.body.https === true;
      if (args.includes("--url")) {
        d.log(link);
        return 0;
      }
      d.log(`One-time link for the home network (10 minutes, works once; ${https ? "encrypted" : "plain http"}${twofa === true ? "; your two-step code is asked next" : ""}; open it on your own device):
${link}`);
      return 0;
    }
    default:
      d.log("Usage: orcie lan on [--port=N] [--wait] | off | status | link [--url]");
      return 1;
  }
}
function diskCleanupCommand(d, args) {
  const s = readSettings(d);
  if (!s) {
    d.log("Not set up yet. Run `orcie setup` first.");
    return 1;
  }
  const on = s.diskCleanup !== false;
  switch (args[0] ?? "status") {
    case "on":
    case "off": {
      const want = args[0] === "on";
      if (want === on) {
        d.log(`The weekly disk cleanup is already ${want ? "on" : "off"}.`);
        return 0;
      }
      const { diskCleanup: _, ...rest2 } = s;
      writeSettings(d, want ? rest2 : { ...rest2, diskCleanup: false });
      d.log(`The weekly disk cleanup is ${want ? "on" : "off"} after \`${orcieCmd(d, "restart")}\`.${want ? "" : " Orcie still tells you when an agent's disk passes 85%."}`);
      return 0;
    }
    case "status":
      d.log(on ? "The weekly disk cleanup is on: each week Orcie removes the agents' npm and pip caches and the build and test output git ignores in checkouts with no uncommitted work. It never touches memory." : `The weekly disk cleanup is off. Run \`${orcieCmd(d, "disk-cleanup on")}\` to turn it on.`);
      return 0;
    default:
      d.log("Usage: orcie disk-cleanup on | off | status");
      return 1;
  }
}
async function browserProfileCommand(d, args) {
  const sub = args[0] ?? "status", io = engineIo(d, false);
  const vm = await currentVm(io);
  if (vm.kind === "own") {
    d.log("Docker here is Orcie's own VM: the browser's profile is loaded at every `orcie up`, nothing to allow.");
    return 0;
  }
  if (vm.kind === "other") {
    d.log("The agents' browser needs Colima. Docker Desktop and OrbStack can't run it safely, so it stays off there.");
    return sub === "status" ? 0 : 1;
  }
  const was = readConsent(d.dataDir)[vm.profile];
  switch (sub) {
    case "on": {
      if (was !== true && !await d.confirm(consentQuestion(vm.profile), true)) {
        d.log("Nothing changed.");
        return 1;
      }
      writeConsent(d.dataDir, vm.profile, true);
      const r = await hardenVm(io, d.root, d.dataDir);
      d.log(r.profile === "loaded" ? `Allowed for your Colima VM "${vm.profile}", and loaded. Agents get their browser at their next start.` : "Allowed, but the profile didn't load. Run `orcie doctor`.");
      return r.profile === "loaded" ? 0 : 1;
    }
    case "off":
      writeConsent(d.dataDir, vm.profile, false);
      d.log(`Orcie won't load its browser's profile into your Colima VM "${vm.profile}" any more; agents' browsers stay off. A profile already loaded stays until the VM restarts.`);
      return 0;
    case "status":
      d.log(was === true ? `Allowed for your Colima VM "${vm.profile}".` : was === false ? `Not allowed for your Colima VM "${vm.profile}" (agents' browsers are off). Run \`orcie browser-profile on\` to allow it.` : `Not asked yet for your Colima VM "${vm.profile}". Run \`orcie browser-profile on\`.`);
      return 0;
    default:
      d.log("Usage: orcie browser-profile on | off | status");
      return 1;
  }
}

// packages/server/src/cli/orcie.ts
import { createPrivateKey as createPrivateKey4 } from "node:crypto";

// packages/server/src/adapters/sqlite-cloud.ts
import { createRequire } from "node:module";

// packages/server/src/adapters/sqlite-setup.ts
function beginSetup(db) {
  db.exec("PRAGMA synchronous = NORMAL");
  const level = runLevel();
  return () => db.exec(`PRAGMA synchronous = ${level}`);
}
function runLevel(env = process.env) {
  return env["ORCIE_TEST_SQLITE_SYNC"] === "OFF" && env["VITEST"] === "true" ? "OFF" : "FULL";
}

// packages/server/src/adapters/sqlite-cloud.ts
import { existsSync as existsSync7, mkdirSync as mkdirSync7 } from "node:fs";
import { join as join8 } from "node:path";
import { pathToFileURL } from "node:url";
var { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
function openSqliteCloud(dataDir2) {
  mkdirSync7(dataDir2, { recursive: true, mode: 448 });
  const db = new DatabaseSync(join8(dataDir2, "orcie.db"));
  const setupDone = beginSetup(db);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS cloud_state (k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS cloud_jti (jti TEXT PRIMARY KEY, exp INTEGER NOT NULL);
  `);
  const get = (k) => db.prepare("SELECT v FROM cloud_state WHERE k = ?").get(k)?.v;
  const put = (k, v) => db.prepare("INSERT INTO cloud_state (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").run(k, v);
  const del = (k) => db.prepare("DELETE FROM cloud_state WHERE k = ?").run(k);
  const store = {
    registration() {
      const id = get("instance_id"), at = get("registered_at");
      return id && at ? { instanceId: id, registeredAt: at } : void 0;
    },
    setRegistration(r) {
      if (!r) {
        del("instance_id");
        del("registered_at");
        return;
      }
      put("instance_id", r.instanceId);
      put("registered_at", r.registeredAt);
    },
    keyList() {
      const t = get("key_list"), v = get("key_list_version");
      return t && v ? { version: Number(v), token: t } : void 0;
    },
    highestVersion: () => Number(get("key_list_highest") ?? "0"),
    setKeyList(l) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const high = Number(get("key_list_highest") ?? "0");
        if (l.version < high) throw new Error("a key list older than one already accepted");
        put("key_list", l.token);
        put("key_list_version", String(l.version));
        put("key_list_highest", String(l.version));
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    useJti(jti, expS, nowS) {
      db.prepare("DELETE FROM cloud_jti WHERE exp <= ?").run(nowS);
      return Number(db.prepare("INSERT OR IGNORE INTO cloud_jti (jti, exp) VALUES (?, ?)").run(jti, expS).changes) === 1;
    },
    nameState() {
      try {
        const v = JSON.parse(get("c1_name") ?? "{}");
        return typeof v === "object" && v !== null ? v : {};
      } catch {
        return {};
      }
    },
    setNameState(n2) {
      put("c1_name", JSON.stringify(n2));
    },
    pendingDelete() {
      const v = get("pending_delete");
      return v !== void 0 && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : void 0;
    },
    setPendingDelete(id) {
      if (id === void 0) del("pending_delete");
      else put("pending_delete", id);
    },
    accountEmail: () => get("account_email"),
    setAccountEmail(e) {
      if (e === void 0) del("account_email");
      else put("account_email", e);
    },
    linkNotice: () => get("link_notice") === "1",
    setLinkNotice(on) {
      if (on) put("link_notice", "1");
      else del("link_notice");
    },
    cloudAccess: () => get("cloud_access") === "1",
    setCloudAccess(on) {
      put("cloud_access", on ? "1" : "0");
    },
    close: () => db.close()
  };
  if (get("cloud_access_migrated") === void 0) {
    if (get("cloud_access") === void 0 && store.nameState().active) put("cloud_access", "1");
    put("cloud_access_migrated", "1");
  }
  setupDone();
  return store;
}
function readCloudName(dataDir2) {
  const path = join8(dataDir2, "orcie.db");
  if (!existsSync7(path)) return void 0;
  let db;
  try {
    const target = existsSync7(`${path}-wal`) ? path : `${pathToFileURL(path).href}?immutable=1`;
    db = new DatabaseSync(target, { readOnly: true });
    const row = db.prepare("SELECT v FROM cloud_state WHERE k = 'c1_name'").get();
    const v = row ? JSON.parse(row.v) : void 0;
    return typeof v?.active === "string" && v.active ? v.active : void 0;
  } catch {
    return void 0;
  } finally {
    try {
      db?.close();
    } catch {
    }
  }
}

// packages/server/src/adapters/peer-identity.ts
import { createHash as createHash6, createPrivateKey, createPublicKey, generateKeyPairSync, sign } from "node:crypto";
import { chmodSync as chmodSync4, existsSync as existsSync8, mkdirSync as mkdirSync8, readFileSync as readFileSync6, writeFileSync as writeFileSync7 } from "node:fs";
import { join as join9 } from "node:path";
var len = (n2) => n2 < 128 ? Buffer.from([n2]) : n2 < 256 ? Buffer.from([129, n2]) : Buffer.from([130, n2 >> 8, n2 & 255]);
var tlv = (tag, ...parts) => {
  const b = Buffer.concat(parts);
  return Buffer.concat([Buffer.from([tag]), len(b.length), b]);
};
var seq = (...p) => tlv(48, ...p);
var oid = (bytes) => tlv(6, Buffer.from(bytes));
var ED25519 = seq(oid([43, 101, 112]));
var name = (cn) => seq(tlv(49, seq(oid([85, 4, 3]), tlv(12, Buffer.from(cn, "utf8")))));
var gtime = (d) => tlv(24, Buffer.from(`${d.toISOString().replace(/[-:T]/g, "").slice(0, 14)}Z`));
function selfSignedCert(priv, pub) {
  const tbs = seq(
    tlv(160, tlv(2, Buffer.from([2]))),
    tlv(2, Buffer.from([1])),
    ED25519,
    name("orcie"),
    seq(gtime(/* @__PURE__ */ new Date("2026-01-01T00:00:00Z")), gtime(/* @__PURE__ */ new Date("2126-01-01T00:00:00Z"))),
    name("orcie"),
    pub.export({ type: "spki", format: "der" })
  );
  const der = seq(tbs, ED25519, tlv(3, Buffer.from([0]), sign(null, tbs, priv)));
  return `-----BEGIN CERTIFICATE-----
${der.toString("base64").match(/.{1,64}/g).join("\n")}
-----END CERTIFICATE-----
`;
}
var rawEd25519 = (k) => k.export({ type: "spki", format: "der" }).subarray(12);
var instanceIdOf = (raw) => createHash6("sha256").update(raw).digest().subarray(0, 16).toString("hex");
function loadPeerIdentity(dataDir2) {
  mkdirSync8(dataDir2, { recursive: true, mode: 448 });
  const file = join9(dataDir2, "peer-key.pem");
  if (!existsSync8(file)) {
    const { privateKey } = generateKeyPairSync("ed25519");
    writeFileSync7(file, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 384 });
  }
  chmodSync4(file, 384);
  const keyPem = readFileSync6(file, "utf8");
  const priv = createPrivateKey(keyPem), pub = createPublicKey(priv);
  const raw = rawEd25519(pub);
  return { instanceId: instanceIdOf(raw), publicKey: raw, keyPem, certPem: selfSignedCert(priv, pub) };
}

// packages/server/src/adapters/instance-tls-order.ts
import { X509Certificate, createHash as createHash8, createPrivateKey as createPrivateKey2, createPublicKey as createPublicKey2 } from "node:crypto";
import { chmodSync as chmodSync5, existsSync as existsSync10, readFileSync as readFileSync8, rmSync as rmSync6, writeFileSync as writeFileSync9 } from "node:fs";
import { join as join12 } from "node:path";

// packages/server/src/adapters/server-key.ts
import { existsSync as existsSync9, mkdirSync as mkdirSync9, readFileSync as readFileSync7, writeFileSync as writeFileSync8 } from "node:fs";
import { homedir as homedir2, platform } from "node:os";
import { dirname as dirname3, join as join10, relative as relative2, resolve as resolve2, isAbsolute as isAbsolute2, win32 as win323 } from "node:path";
import { createHash as createHash7, createHmac as createHmac2, randomBytes as randomBytes5 } from "node:crypto";
function defaultKeyPath(env = process.env, os = platform()) {
  const local = env["LOCALAPPDATA"];
  if (os === "win32" && !env["XDG_CONFIG_HOME"] && local && win323.isAbsolute(local)) return win323.join(local, "Orcie", "config", "server.key");
  const xdg = env["XDG_CONFIG_HOME"];
  const base = xdg && isAbsolute2(xdg) ? xdg : os === "darwin" ? join10(homedir2(), "Library", "Application Support") : join10(homedir2(), ".config");
  return join10(base, "automapal-orcie", "server.key");
}
var inside = (child, parent) => {
  const r = relative2(resolve2(parent), resolve2(child));
  return r === "" || !r.startsWith("..") && !isAbsolute2(r);
};
function openServerKey(opts) {
  const path = opts.path ?? defaultKeyPath();
  for (const [dir, what] of [[opts.dataDir, "data"], [opts.repoDir, "repository"]]) {
    if (dir && inside(path, dir)) throw new Error(`refusing to start: the server key file must be outside the ${what} folder`);
  }
  let cached;
  return {
    load(create) {
      if (cached) return cached;
      if (opts.envKey) {
        const k2 = Buffer.from(opts.envKey, "base64");
        if (k2.length !== 32) throw new Error("ORCIE_SERVER_KEY must be 32 bytes, base64");
        return cached = k2;
      }
      if (existsSync9(path)) {
        if (!isPrivate(path)) makePrivate(path);
        const k2 = Buffer.from(readFileSync7(path, "utf8").trim(), "base64");
        if (k2.length !== 32) return void 0;
        return cached = k2;
      }
      if (!create) return void 0;
      mkdirSync9(dirname3(path), { recursive: true, mode: 448 });
      makePrivate(dirname3(path), void 0, { dir: true });
      const k = randomBytes5(32);
      writeFileSync8(path, k.toString("base64") + "\n", { mode: 384, flag: "wx" });
      makePrivate(path);
      return cached = k;
    }
  };
}
var derive = (key, purpose) => createHmac2("sha256", key).update(`orcie/${purpose}`).digest();
var keyFingerprint = (key) => createHash7("sha256").update(derive(key, "fingerprint")).digest("hex").slice(0, 32);

// packages/server/src/adapters/instance-tls-cert.ts
import { dirname as dirname4, join as join11 } from "node:path";
var TLS_CERT_FILE = "instance-tls.crt";
var defaultTlsDir = (env = process.env) => dirname4(defaultKeyPath(env));

// packages/server/src/adapters/instance-tls-order.ts
var GIVE_UP_MS = 20 * 6e4;
var spkiFingerprint = (certPem) => createHash8("sha256").update(new X509Certificate(certPem).publicKey.export({ type: "spki", format: "der" })).digest("hex");
function readInstanceCert(dir = defaultTlsDir()) {
  try {
    const pem = readFileSync8(join12(dir, TLS_CERT_FILE), "utf8");
    return { fingerprint: spkiFingerprint(pem), notAfter: new Date(new X509Certificate(pem).validTo).toISOString() };
  } catch {
    return void 0;
  }
}

// packages/server/src/adapters/cloud-client.ts
import { createPublicKey as createPublicKey4, randomBytes as randomBytes6, sign as sign2 } from "node:crypto";

// packages/server/src/domain/cloud-push.ts
import { createHash as createHash9, timingSafeEqual as timingSafeEqual2, verify as verify2 } from "node:crypto";

// packages/server/src/domain/cloud-signin.ts
import { createPublicKey as createPublicKey3, verify } from "node:crypto";
var CLOUD_ISSUER = "https://orcie.automapal.com";
var KEY_MAX_LIFETIME_S = 8 * 24 * 3600;
var ASSERTION_MAX_LIFETIME_S = 120;
var DRIFT_S = 30;
var KEY_LIST_MAX_AGE_S = 48 * 3600;
var KEY_LIST_MIN_VERSION = 17960832e4;
var KID = /^[A-Za-z0-9_-]{1,64}$/;
var JTI = /^[A-Za-z0-9_-]{16,128}$/;
var SUB = /^[A-Za-z0-9_-]{1,255}$/;
var INSTANCE = /^[A-Za-z0-9_-]{1,64}$/;
var B64U = /^[A-Za-z0-9_-]*$/;
var no = (reason) => ({ ok: false, reason });
var isObj4 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var int = (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
function ed25519Key(x) {
  if (!B64U.test(x)) return void 0;
  const raw = Buffer.from(x, "base64url");
  if (raw.length !== 32) return void 0;
  try {
    return createPublicKey3({ key: { kty: "OKP", crv: "Ed25519", x }, format: "jwk" });
  } catch {
    return void 0;
  }
}
function parseJws(token, typ) {
  if (typeof token !== "string" || token.length > 16384) return no("malformed");
  const parts = token.split(".");
  if (parts.length !== 3 || !parts.every((p) => p.length > 0 && B64U.test(p))) return no("malformed");
  let header, payload;
  try {
    header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return no("malformed");
  }
  if (!isObj4(header) || !isObj4(payload)) return no("malformed");
  if (header["alg"] !== "EdDSA") return no("alg");
  if (header["typ"] !== typ) return no("typ");
  if ("crit" in header) return no("crit");
  const sig = Buffer.from(parts[2], "base64url");
  if (sig.length !== 64) return no("signature");
  return { ok: true, value: { header, payload, signed: Buffer.from(`${parts[0]}.${parts[1]}`), sig } };
}
function verifyKeyList(token, root2, nowS, minVersion = KEY_LIST_MIN_VERSION, issuer = CLOUD_ISSUER) {
  const p = parseJws(token, "orcie-keys+jwt");
  if (!p.ok) return p;
  if (!verify(null, p.value.signed, root2, p.value.sig)) return no("signature");
  const b = p.value.payload;
  if (b["iss"] !== issuer) return no("iss");
  if (!int(b["version"]) || b["version"] < 1) return no("version");
  if (b["version"] < minVersion) return no("version_min");
  if (!int(b["iat"]) || b["iat"] > nowS + DRIFT_S) return no("iat");
  if (b["iat"] < nowS - KEY_LIST_MAX_AGE_S) return no("stale");
  const raw = b["keys"];
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 10) return no("keys");
  const keys = [];
  for (const k of raw) {
    if (!isObj4(k) || typeof k["kid"] !== "string" || !KID.test(k["kid"]) || typeof k["x"] !== "string") return no("key");
    if (!int(k["exp"])) return no("key_exp");
    if (k["exp"] > b["iat"] + KEY_MAX_LIFETIME_S) return no("key_lifetime");
    if (keys.some((x) => x.kid === k["kid"])) return no("key_duplicate");
    const key = ed25519Key(k["x"]);
    if (!key) return no("key");
    keys.push({ kid: k["kid"], key, exp: k["exp"] });
  }
  return { ok: true, value: { version: b["version"], iat: b["iat"], keys } };
}
function acceptsKeyList(held, next) {
  if (!held) return true;
  return next.version > held.version || next.version === held.version && next.token === held.token;
}
var liveKeys = (list, nowS, minVersion = KEY_LIST_MIN_VERSION) => {
  if (!list || list.version < minVersion || list.iat > nowS + DRIFT_S || list.iat < nowS - KEY_LIST_MAX_AGE_S) return [];
  return list.keys.filter((k) => k.exp > nowS);
};
function verifyAssertion(token, o) {
  const p = parseJws(token, "orcie-signin+jwt");
  if (!p.ok) return p;
  const kid = p.value.header["kid"];
  if (typeof kid !== "string" || !KID.test(kid)) return no("kid");
  const key = o.keys.find((k) => k.kid === kid && k.exp > o.nowS);
  if (!key) return no("unknown_kid");
  if (!verify(null, p.value.signed, key.key, p.value.sig)) return no("signature");
  const b = p.value.payload;
  if (b["iss"] !== (o.issuer ?? CLOUD_ISSUER)) return no("iss");
  if (!INSTANCE.test(o.instanceId) || b["aud"] !== o.instanceId) return no("aud");
  if (b["purpose"] !== o.purpose) return no("purpose");
  if (typeof b["nonce"] !== "string" || o.nonce.length < 16 || b["nonce"] !== o.nonce) return no("nonce");
  const { iat, nbf, exp } = b;
  if (!int(iat) || !int(nbf) || !int(exp)) return no("time");
  if (exp <= iat || exp - iat > ASSERTION_MAX_LIFETIME_S || nbf > exp) return no("lifetime");
  if (iat > o.nowS + DRIFT_S || nbf > o.nowS + DRIFT_S) return no("not_yet_valid");
  if (exp + DRIFT_S <= o.nowS) return no("expired");
  if (typeof b["jti"] !== "string" || !JTI.test(b["jti"])) return no("jti");
  if (typeof b["sub"] !== "string" || !SUB.test(b["sub"])) return no("sub");
  const email = b["email"];
  if (typeof email !== "string" || email.length > 320 || !/^[^@\s]+@[^@\s]+$/.test(email)) return no("email");
  if (typeof b["email_verified"] !== "boolean") return no("email_verified");
  const name2 = typeof b["name"] === "string" && b["name"].trim() ? b["name"].trim().slice(0, 80) : email.split("@")[0];
  if (!o.useJti(b["jti"], exp + DRIFT_S)) return no("replay");
  return { ok: true, value: { sub: b["sub"], email: email.toLowerCase(), emailVerified: b["email_verified"], name: name2, jti: b["jti"], exp } };
}

// packages/server/src/domain/cloud-push.ts
var CHAT_PUSH_TYP = "orcie-chat-push+jwt";
var PUSH_MAX_LIFETIME_S = 60;
var TOKEN3 = /^[A-Za-z0-9_.:/@-]{1,256}$/;
var HEX64 = /^[0-9a-f]{64}$/;
var no2 = (reason) => ({ ok: false, reason });
var int2 = (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
function verifyPushEnvelope(token, body, o) {
  const p = parseJws(token, CHAT_PUSH_TYP);
  if (!p.ok) return p;
  const kid = p.value.header["kid"];
  if (typeof kid !== "string" || !KID.test(kid)) return no2("kid");
  const key = o.keys.find((k) => k.kid === kid && k.exp > o.nowS);
  if (!key) return no2("unknown_kid");
  if (!verify2(null, p.value.signed, key.key, p.value.sig)) return no2("signature");
  const b = p.value.payload;
  if (b["iss"] !== (o.issuer ?? CLOUD_ISSUER)) return no2("iss");
  if (!INSTANCE.test(o.instanceId) || b["aud"] !== o.instanceId) return no2("aud");
  const { iat, exp } = b;
  if (!int2(iat) || !int2(exp)) return no2("time");
  if (exp <= iat || exp - iat > PUSH_MAX_LIFETIME_S) return no2("lifetime");
  if (iat > o.nowS + DRIFT_S) return no2("not_yet_valid");
  if (exp + DRIFT_S <= o.nowS) return no2("expired");
  const jti = b["jti"];
  if (typeof jti !== "string" || !JTI.test(jti)) return no2("jti");
  const kind2 = b["kind"];
  if (kind2 !== "event" && kind2 !== "pair") return no2("kind");
  const provider = b["provider"], space = b["space"], ref = b["binding_ref"];
  if (typeof provider !== "string" || !TOKEN3.test(provider)) return no2("provider");
  if (typeof space !== "string" || !TOKEN3.test(space)) return no2("space");
  if (kind2 === "event" ? typeof ref !== "string" || !TOKEN3.test(ref) : ref !== void 0) return no2("binding_ref");
  const hash = b["body_sha256"];
  if (typeof hash !== "string" || !HEX64.test(hash)) return no2("body_sha256");
  if (!timingSafeEqual2(Buffer.from(hash, "hex"), createHash9("sha256").update(body).digest())) return no2("body_sha256");
  if (!o.useJti(jti, exp + DRIFT_S)) return no2("replay");
  return { ok: true, value: { jti, exp, kind: kind2, provider, space, ...kind2 === "event" ? { bindingRef: ref } : {} } };
}

// packages/server/src/adapters/cloud-client.ts
var CLOUD_URL = "https://orcie.automapal.com";
var CLOUD_ROOT_PUBLIC = "EZK7a6Alm5uyYTnx7QaXgef-U-WwC_27TSKfWjqaEbk";
function pinnedCloudRoot() {
  return createPublicKey4({ key: { kty: "OKP", crv: "Ed25519", x: CLOUD_ROOT_PUBLIC }, format: "jwk" });
}
var REFRESH_MS = 5 * 6e4;
var MAX_BYTES2 = 64 * 1024;
async function capped(r, max = MAX_BYTES2) {
  if (Number(r.headers.get("content-length") ?? "0") > max || !r.body) {
    await r.body?.cancel().catch(() => void 0);
    return r.body ? void 0 : "";
  }
  const reader = r.body.getReader();
  const parts = [];
  let n2 = 0;
  for (; ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    n2 += value.length;
    if (n2 > max) {
      await reader.cancel().catch(() => void 0);
      return void 0;
    }
    parts.push(value);
  }
  return Buffer.concat(parts).toString("utf8");
}
var SIGN_REGISTER = "orcie-c0-register\n";
var SIGN_EXCHANGE = "orcie-c0-exchange\n";
var SIGN_CLAIM = "orcie-c1-claim\n";
var SIGN_DELETE = "orcie-c1-delete\n";
var SIGN_CERT = "orcie-c1-cert\n";
var SIGN_CERT_GET = "orcie-c1-cert-get\n";
var SIGN_LAN_ADDRESS = "orcie-d144-lan-address\n";
var SIGN_D84_REGISTER = "orcie-d84-register\n";
var SIGN_MEMBERS = "orcie-3242-members\n";
var SIGN_CHAT_CALL = "orcie-c1-chat-call\n";
var SIGN_CHAT_CODE = "orcie-c1-chat-code\n";
var SIGN_CHAT_BIND = "orcie-c1-chat-bind\n";
var SIGN_CHAT_UNBIND = "orcie-c1-chat-unbind\n";
var CHAT_CALL_MAX = { body: 2 * PLUGIN_CLOUD_CALL_LIMITS.bodyBytes + 65536, media: Math.ceil(PLUGIN_CLOUD_CALL_LIMITS.mediaBytes * 4 / 3) + 65536 };
var HTTP_STATUS = (v) => typeof v === "number" && Number.isInteger(v) && v >= 100 && v <= 599;
var REQUEST_ID = /^[A-Za-z0-9_-]{1,128}$/;
var CHALLENGE = /^[A-Za-z0-9_-]{43}$/;
function createCloudSignIn(o) {
  const base = (o.base ?? CLOUD_URL).replace(/\/+$/, "");
  const doFetch = o.fetch ?? fetch;
  let parsed;
  let lastTry = -Infinity;
  let pending;
  const held = () => {
    const h = o.store.keyList();
    if (!h) return void 0;
    if (parsed?.token === h.token) return parsed.list;
    const r = verifyKeyList(h.token, o.root, o.nowS(), void 0, o.issuer);
    if (!r.ok || r.value.version !== h.version) return void 0;
    parsed = { token: h.token, list: r.value };
    return r.value;
  };
  const refresh = async () => {
    lastTry = o.nowMs();
    let token;
    try {
      const r = await doFetch(`${base}/api/v1/keys`, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(1e4), headers: { accept: "application/jose" } });
      if (r.status !== 200) {
        await r.body?.cancel().catch(() => void 0);
        return;
      }
      token = (await capped(r))?.trim();
    } catch {
      return;
    }
    if (!token) return;
    const v = verifyKeyList(token, o.root, o.nowS(), void 0, o.issuer);
    if (!v.ok) {
      o.onKeyListRefused?.(v.reason);
      return;
    }
    const h = o.store.keyList();
    const highest = Math.max(o.store.highestVersion(), h?.version ?? 0);
    if (!acceptsKeyList(h ? { version: highest, token: h.token } : highest > 0 ? { version: highest, token: "" } : void 0, { version: v.value.version, token })) {
      o.onKeyListRefused?.("rollback");
      return;
    }
    if (h?.token === token) return;
    o.store.setKeyList({ version: v.value.version, token });
    parsed = { token, list: v.value };
  };
  const signedPost = async (path, body, label = SIGN_CLAIM, max = MAX_BYTES2) => {
    const raw = JSON.stringify(body);
    try {
      const r = await doFetch(`${base}${path}`, {
        method: "POST",
        redirect: "manual",
        signal: AbortSignal.timeout(15e3),
        headers: { "content-type": "application/json", "orcie-instance-signature": sign2(null, Buffer.from(label + raw), o.instanceKey).toString("base64url") },
        body: raw
      });
      const text = await capped(r, max);
      let json2;
      try {
        json2 = text ? JSON.parse(text) : void 0;
      } catch {
        json2 = void 0;
      }
      return { status: r.status, ...typeof json2 === "object" && json2 !== null && !Array.isArray(json2) ? { json: json2 } : {} };
    } catch {
      return { status: 0 };
    }
  };
  const api = {
    instanceId: () => o.store.registration()?.instanceId,
    async nameAvailable(name2, opts) {
      const q = new URLSearchParams(opts?.anonymous ? { name: name2 } : { name: name2, key: o.instancePublic.toString("base64url") });
      try {
        const r = await doFetch(`${base}/api/v1/name-check?${q}`, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(5e3) });
        const text = await capped(r);
        if (r.status !== 200 || !text) return void 0;
        const j = JSON.parse(text);
        if (j["name"] !== name2 || typeof j["available"] !== "boolean") return void 0;
        if (j["available"]) return { available: true };
        const reason = j["reason"];
        return reason === "taken" || reason === "held" || reason === "reserved" || reason === "invalid" ? { available: false, reason } : void 0;
      } catch {
        return void 0;
      }
    },
    available: () => api.instanceId() !== void 0 && liveKeys(held(), o.nowS()).length > 0,
    verifyPush(token, body) {
      const instanceId = api.instanceId();
      if (!instanceId) return { ok: false, reason: "aud" };
      return verifyPushEnvelope(token, body, { ...o.issuer ? { issuer: o.issuer } : {}, keys: liveKeys(held(), o.nowS()), instanceId, nowS: o.nowS(), useJti: (j, exp) => o.store.useJti(j, exp, o.nowS()) });
    },
    async chatCall(b, req) {
      const instanceId = api.instanceId();
      if (!instanceId) return { kind: "error", code: "cloud_refused" };
      let body;
      if (req.body !== void 0) {
        try {
          body = JSON.parse(req.body);
        } catch {
          return { kind: "error", code: "bad_params" };
        }
        if (typeof body !== "object" || body === null || Array.isArray(body)) return { kind: "error", code: "bad_params" };
      }
      const r = await signedPost("/api/v1/chat/call", {
        instance_id: instanceId,
        provider: b.provider,
        space: b.space,
        binding_ref: b.bindingRef,
        method: req.method,
        path: req.path,
        ...req.query ? { query: req.query } : {},
        ...body !== void 0 ? { body } : {},
        // Q163 [automapal-orcie-be-2]: the upload part, the one `media` the cloud takes, with its data as unpadded base64url.
        ...req.upload ? { media: { content_type: req.upload.content_type, data: Buffer.from(req.upload.data, "base64").toString("base64url") } } : {},
        nonce: randomBytes6(18).toString("base64url"),
        iat: o.nowS()
      }, SIGN_CHAT_CALL, req.media ? CHAT_CALL_MAX.media : CHAT_CALL_MAX.body);
      if (r.status === 0 || r.status >= 500) return { kind: "error", code: "cloud_unreachable" };
      if (r.status === 429) return { kind: "error", code: "rate_limited" };
      if (r.status === 403 && r.json?.["error"] === "path_not_allowed") return { kind: "error", code: "path_not_allowed" };
      if (r.status !== 200) return { kind: "error", code: "cloud_refused" };
      const status2 = r.json?.["status"], got = r.json?.["body"], ct = r.json?.["content_type"];
      if (!HTTP_STATUS(status2) || typeof got !== "string" || !/^[A-Za-z0-9_-]*$/.test(got) || ct !== void 0 && (typeof ct !== "string" || ct.length > 200)) return { kind: "error", code: "bad_response" };
      const headers = typeof ct === "string" && ct !== "" ? { "content-type": ct } : {};
      const raw = Buffer.from(got, "base64url");
      return { kind: "ok", status: status2, headers, body: req.media ? raw.toString("base64") : raw.toString("utf8") };
    },
    // Q159: the cloud's wire is chat-google.ts registerCode / bind / unbind. A 5xx or no answer is `cloud_unreachable`.
    async chatCode(provider, codeHash, expS) {
      const instanceId = api.instanceId();
      if (!instanceId) return { kind: "refused" };
      const r = await signedPost("/api/v1/chat/codes", { instance_id: instanceId, provider, code_hash: codeHash, exp: expS, nonce: randomBytes6(18).toString("base64url"), iat: o.nowS() }, SIGN_CHAT_CODE);
      if (r.status === 0 || r.status >= 500) return { kind: "cloud_unreachable" };
      if (r.status === 200 && r.json?.["ok"] === true) return { kind: "ok" };
      if (r.status === 429 && r.json?.["error"] === "too_many_codes") return { kind: "too_many_codes" };
      if (r.status === 409 && r.json?.["error"] === "duplicate") return { kind: "duplicate" };
      return { kind: "refused" };
    },
    async chatBind(provider, space, bindingRef) {
      const instanceId = api.instanceId();
      if (!instanceId) return { kind: "refused" };
      const r = await signedPost("/api/v1/chat/spaces", { instance_id: instanceId, provider, space, binding_ref: bindingRef, nonce: randomBytes6(18).toString("base64url"), iat: o.nowS() }, SIGN_CHAT_BIND);
      if (r.status === 0 || r.status >= 500) return { kind: "cloud_unreachable" };
      if (r.status === 200 && r.json?.["ok"] === true) return { kind: "ok" };
      if (r.status === 404) return { kind: "not_pending" };
      if (r.status === 409 && r.json?.["error"] === "space_taken") return { kind: "space_taken" };
      if (r.status === 429 && r.json?.["error"] === "too_many_spaces") return { kind: "too_many_spaces" };
      return { kind: "refused" };
    },
    async chatUnbind(provider, space) {
      const instanceId = api.instanceId();
      if (!instanceId) return { kind: "refused" };
      const r = await signedPost("/api/v1/chat/spaces/delete", { instance_id: instanceId, provider, space, nonce: randomBytes6(18).toString("base64url"), iat: o.nowS() }, SIGN_CHAT_UNBIND);
      if (r.status === 0 || r.status >= 500) return { kind: "cloud_unreachable" };
      if (r.status === 200 && r.json?.["deleted"] === true) return { kind: "deleted" };
      if (r.status === 404) return { kind: "unknown" };
      return { kind: "refused" };
    },
    authorizeUrl(p) {
      const q = new URLSearchParams({ instance: api.instanceId() ?? "", purpose: p.purpose, state: p.state, nonce: p.nonce, redirect_uri: p.redirectUri });
      return `${base}/signin?${q}`;
    },
    async refreshKeys() {
      if (pending) return pending;
      if (o.nowMs() - lastTry < REFRESH_MS) return;
      pending = refresh().finally(() => {
        pending = void 0;
      });
      return pending;
    },
    async register(name2) {
      const post = async (path, body) => {
        const r = await doFetch(`${base}${path}`, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(15e3), headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
        if (r.status !== 200) {
          await r.body?.cancel().catch(() => void 0);
          return { status: r.status };
        }
        const text = await capped(r);
        let json2;
        try {
          json2 = text === void 0 ? void 0 : JSON.parse(text);
        } catch {
          json2 = void 0;
        }
        return { status: 200, ...typeof json2 === "object" && json2 !== null && !Array.isArray(json2) ? { json: json2 } : {} };
      };
      let start;
      try {
        start = await post("/api/v1/instances", { public_key: o.instancePublic.toString("base64url"), ...name2 ? { name: name2 } : {} });
      } catch {
        return { ok: false, reason: "cloud_unreachable" };
      }
      if (start.status >= 500) return { ok: false, reason: "cloud_unreachable" };
      const requestId = start.json?.["request_id"], challenge = start.json?.["challenge"], approve = start.json?.["approve_url"];
      let approveUrl;
      try {
        approveUrl = typeof approve === "string" ? new URL(approve) : void 0;
      } catch {
        approveUrl = void 0;
      }
      if (typeof requestId !== "string" || !REQUEST_ID.test(requestId) || typeof challenge !== "string" || !CHALLENGE.test(challenge) || !approveUrl || approveUrl.origin !== new URL(base).origin) return { ok: false, reason: "refused" };
      const signature = sign2(null, Buffer.from(SIGN_REGISTER + challenge), o.instanceKey).toString("base64url");
      return {
        ok: true,
        approveUrl: approveUrl.toString(),
        async finish() {
          let r;
          try {
            r = await post(`/api/v1/instances/${requestId}/complete`, { signature });
          } catch {
            return "cloud_unreachable";
          }
          if (r.status === 202 || r.status === 409 || r.status === 425) return "waiting";
          if (r.status >= 500) return "cloud_unreachable";
          const id = r.json?.["instance_id"];
          if (r.status !== 200 || typeof id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return "refused";
          o.store.setRegistration({ instanceId: id, registeredAt: new Date(o.nowMs()).toISOString() });
          lastTry = -Infinity;
          await api.refreshKeys();
          return "registered";
        }
      };
    },
    async connect(name2, nonce) {
      const pk = o.instancePublic.toString("base64url"), iat = o.nowS();
      const sig = sign2(null, Buffer.from(`${SIGN_D84_REGISTER}${pk}
${name2}
${nonce}
${iat}`), o.instanceKey).toString("base64url");
      const post = async (path, body) => {
        try {
          const r = await doFetch(`${base}${path}`, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(15e3), headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
          const text = await capped(r);
          let json2;
          try {
            json2 = text ? JSON.parse(text) : void 0;
          } catch {
            json2 = void 0;
          }
          return { status: r.status, ...typeof json2 === "object" && json2 !== null && !Array.isArray(json2) ? { json: json2 } : {} };
        } catch {
          return { status: 0 };
        }
      };
      const start = await post("/api/v1/instances", { public_key: pk, name: name2, nonce, iat, sig });
      if (start.status === 0 || start.status >= 500) return { ok: false, reason: "cloud_unreachable" };
      if (start.status === 429) return { ok: false, reason: "rate_limited" };
      const requestId = start.json?.["request_id"], challenge = start.json?.["challenge"], approve = start.json?.["approve_url"];
      let approveUrl;
      try {
        approveUrl = typeof approve === "string" ? new URL(approve) : void 0;
      } catch {
        approveUrl = void 0;
      }
      if (start.status !== 200 || typeof requestId !== "string" || !REQUEST_ID.test(requestId) || typeof challenge !== "string" || !CHALLENGE.test(challenge) || !approveUrl || approveUrl.origin !== new URL(base).origin || !approveUrl.searchParams.get("t")) return { ok: false, reason: "refused" };
      const signature = sign2(null, Buffer.from(SIGN_REGISTER + challenge), o.instanceKey).toString("base64url");
      const uc = start.json?.["user_code"];
      const userCode = typeof uc === "string" && /^[BCDFGHJKMNPQRSTVWXZ]{4}-[BCDFGHJKMNPQRSTVWXZ]{4}$/.test(uc) ? uc : void 0;
      return {
        ok: true,
        approveUrl: approveUrl.toString(),
        ...userCode ? { userCode, linkUrl: `${new URL(base).origin}/link` } : {},
        async finish() {
          const r = await post(`/api/v1/instances/${requestId}/complete`, { signature });
          if (r.status === 0 || r.status >= 500) return { kind: "cloud_unreachable" };
          if (r.status === 202 || r.status === 429) return { kind: "waiting" };
          if (r.status === 409) return { kind: "name_taken" };
          if (r.status === 410) return { kind: "expired" };
          const id = r.json?.["instance_id"], got = r.json?.["name"], tok = r.json?.["id_token"];
          if (r.status !== 200 || typeof id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(id) || got !== name2 || typeof tok !== "string" || tok.length > 8192) return { kind: "refused" };
          return { kind: "registered", instanceId: id, name: name2, idToken: tok };
        }
      };
    },
    async claimName(name2) {
      const instanceId = api.instanceId();
      if (!instanceId) return { ok: false, code: "not_registered" };
      const r = await signedPost("/api/v1/names", { instance_id: instanceId, name: name2, nonce: randomBytes6(18).toString("base64url"), iat: o.nowS() });
      if (r.status === 0 || r.status >= 500) return { ok: false, code: "cloud_unreachable" };
      const err = r.json?.["error"];
      if (r.status === 409) return { ok: false, code: err === "name_held" ? "name_held" : "name_taken" };
      if (r.status === 400 && (err === "name_reserved" || err === "name_invalid")) return { ok: false, code: err };
      const requestId = r.json?.["request_id"], approve = r.json?.["approve_url"];
      let approveUrl;
      try {
        approveUrl = typeof approve === "string" ? new URL(approve) : void 0;
      } catch {
        approveUrl = void 0;
      }
      if (r.status !== 200 || typeof requestId !== "string" || !REQUEST_ID.test(requestId) || !approveUrl || approveUrl.origin !== new URL(base).origin) return { ok: false, code: "refused" };
      return { ok: true, requestId, approveUrl: approveUrl.toString() };
    },
    async reportLanAddresses(name2, addresses) {
      const instanceId = api.instanceId();
      if (!instanceId) return { kind: "refused", code: "not_registered" };
      const r = await signedPost("/api/v1/names/lan-address", { instance_id: instanceId, name: name2, addresses: [...addresses], nonce: randomBytes6(18).toString("base64url"), iat: o.nowS() }, SIGN_LAN_ADDRESS);
      if (r.status === 0 || r.status >= 500) return { kind: "cloud_unreachable" };
      if (r.status === 200) return { kind: "ok" };
      if (r.status === 429) {
        const ra = Number(r.json?.["retry_after"]);
        return { kind: "rate_limited", retryAfterS: Number.isFinite(ra) && ra > 0 ? Math.min(ra, 86400) : 600 };
      }
      return { kind: "refused", code: typeof r.json?.["error"] === "string" ? String(r.json["error"]).slice(0, 40) : `http_${r.status}` };
    },
    async reportMembers(subs) {
      const instanceId = api.instanceId();
      if (!instanceId) return { kind: "refused", code: "not_registered" };
      const r = await signedPost("/api/v1/instances/members", { instance_id: instanceId, subs: [...subs], nonce: randomBytes6(18).toString("base64url"), iat: o.nowS() }, SIGN_MEMBERS);
      if (r.status === 0 || r.status >= 500) return { kind: "cloud_unreachable" };
      if (r.status === 200) return { kind: "ok" };
      if (r.status === 429) {
        const ra = Number(r.json?.["retry_after"]);
        return { kind: "rate_limited", retryAfterS: Number.isFinite(ra) && ra > 0 ? Math.min(ra, 86400) : 600 };
      }
      return { kind: "refused", code: typeof r.json?.["error"] === "string" ? String(r.json["error"]).slice(0, 40) : `http_${r.status}` };
    },
    async orderCert(name2, csrPem, opts) {
      const instanceId = api.instanceId();
      if (!instanceId) return { kind: "refused", code: "not_registered" };
      const r = await signedPost("/api/v1/certs", { instance_id: instanceId, name: name2, csr: csrPem, ...opts?.lan ? { lan: true } : {}, nonce: randomBytes6(18).toString("base64url"), iat: o.nowS() }, SIGN_CERT);
      if (r.status === 0 || r.status >= 500) return { kind: "cloud_unreachable" };
      const id = r.json?.["order_id"];
      const readyBy = Number(r.json?.["ready_by"]);
      if (r.status === 202 && typeof id === "string" && /^[0-9a-f-]{36}$/.test(id)) return { kind: "accepted", orderId: id, ...r.json?.["status"] === "queued" && Number.isFinite(readyBy) ? { readyBy } : {} };
      if (r.status === 409 && r.json?.["error"] === "order_in_progress") return { kind: "busy" };
      if (r.status === 429) {
        const ra = Number(r.json?.["retry_after"]);
        return { kind: "rate_limited", retryAfterS: Number.isFinite(ra) && ra > 0 ? Math.min(ra, 8 * 86400) : 3600 };
      }
      return { kind: "refused", code: typeof r.json?.["error"] === "string" ? String(r.json["error"]).slice(0, 40) : `http_${r.status}` };
    },
    async pollCert(orderId) {
      const instanceId = api.instanceId();
      if (!instanceId || !/^[0-9a-f-]{36}$/.test(orderId)) return { kind: "unknown" };
      const iat = String(o.nowS());
      try {
        const r = await doFetch(`${base}/api/v1/certs/${orderId}`, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(15e3), headers: {
          "orcie-instance-id": instanceId,
          "orcie-instance-iat": iat,
          "orcie-instance-signature": sign2(null, Buffer.from(`${SIGN_CERT_GET}${instanceId}
${orderId}
${iat}`), o.instanceKey).toString("base64url")
        } });
        const text = await capped(r);
        let j = {};
        try {
          const v = text ? JSON.parse(text) : {};
          if (v && typeof v === "object") j = v;
        } catch {
        }
        if (r.status === 202) return j["status"] === "queued" && Number.isFinite(Number(j["ready_by"])) ? { kind: "queued", readyBy: Number(j["ready_by"]) } : { kind: "pending" };
        if (r.status === 200 && typeof j["chain_pem"] === "string") return { kind: "done", chainPem: j["chain_pem"] };
        if (r.status === 404) return { kind: "unknown" };
        if (r.status === 502 || r.status === 504) return { kind: "failed", code: j["error"] === "acme_timeout" ? "acme_timeout" : "acme_failed" };
        return { kind: r.status >= 500 ? "cloud_unreachable" : "unknown" };
      } catch {
        return { kind: "cloud_unreachable" };
      }
    },
    async deregister(instanceId, opts) {
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(instanceId)) return { result: "unknown" };
      const r = await signedPost("/api/v1/instances/delete", { instance_id: instanceId, nonce: randomBytes6(18).toString("base64url"), iat: o.nowS(), ...opts?.freeName ? { free_name: true } : {} }, SIGN_DELETE);
      if (r.status === 200 && r.json?.["deleted"] === true) return { result: "deleted" };
      const err = r.json?.["error"];
      if (r.status === 404 && err === "unknown_instance") return { result: "unknown" };
      if (r.status === 0 || r.status >= 500) return { result: "retry", reason: "cloud_unreachable" };
      if (r.status === 400 && err === "request_expired") return { result: "retry", reason: "request_expired" };
      return { result: "retry", reason: r.status === 404 ? "cloud_not_updated" : "cloud_refused" };
    },
    async completeName(requestId) {
      const instanceId = api.instanceId();
      if (!instanceId || !REQUEST_ID.test(requestId)) return { kind: "refused", code: "not_registered" };
      const r = await signedPost(`/api/v1/names/${requestId}/complete`, { instance_id: instanceId, request_id: requestId, nonce: randomBytes6(18).toString("base64url"), iat: o.nowS() });
      if (r.status === 0 || r.status >= 500) return { kind: "cloud_unreachable" };
      if (r.status === 202) return { kind: "waiting" };
      const name2 = r.json?.["name"];
      if (r.status === 200 && typeof name2 === "string") return { kind: "approved", name: name2, changed: r.json?.["name_changed"] === true };
      const err = r.json?.["error"];
      return { kind: "refused", code: typeof err === "string" && /^[a-z_]{1,32}$/.test(err) ? err : r.status === 403 ? "refused" : "not_found" };
    },
    async exchange(p) {
      const instanceId = api.instanceId();
      if (!instanceId) return { ok: false, reason: "not_registered" };
      const body = JSON.stringify({ instance_id: instanceId, code: p.code, nonce: p.nonce, iat: o.nowS() });
      let assertion, idToken;
      try {
        const r2 = await doFetch(`${base}/api/v1/signin/exchange`, {
          method: "POST",
          redirect: "manual",
          signal: AbortSignal.timeout(15e3),
          headers: { "content-type": "application/json", "orcie-instance-signature": sign2(null, Buffer.from(SIGN_EXCHANGE + body), o.instanceKey).toString("base64url") },
          body
        });
        if (r2.status !== 200) {
          await r2.body?.cancel().catch(() => void 0);
          return { ok: false, reason: r2.status >= 500 ? "cloud_unreachable" : "exchange_refused" };
        }
        const text = await capped(r2);
        const j = text === void 0 ? void 0 : JSON.parse(text);
        assertion = j?.assertion;
        idToken = j?.id_token;
      } catch (e) {
        return { ok: false, reason: e instanceof SyntaxError ? "exchange_refused" : "cloud_unreachable" };
      }
      if (typeof assertion !== "string") return { ok: false, reason: "exchange_refused" };
      const check = (keys) => verifyAssertion(assertion, { ...o.issuer ? { issuer: o.issuer } : {}, keys: liveKeys(keys, o.nowS()), instanceId, purpose: p.purpose, nonce: p.nonce, nowS: o.nowS(), useJti: (j, exp) => o.store.useJti(j, exp, o.nowS()) });
      let r = check(held());
      if (!r.ok && r.reason === "unknown_kid") {
        await api.refreshKeys();
        r = check(held());
      }
      return r.ok && typeof idToken === "string" && idToken.length <= 8192 ? { ok: true, value: { ...r.value, idToken } } : r;
    }
  };
  return api;
}

// packages/server/src/adapters/cloud-profile.ts
import { createPublicKey as createPublicKey5 } from "node:crypto";
var HTTPS_ORIGIN = /^https:\/\/[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?(:[1-9][0-9]{0,4})?$/;
var LOOPBACK_HTTP = /^http:\/\/(127\.0\.0\.1|localhost):[1-9][0-9]{0,4}$/;
var DOMAIN = /^(?=.{3,200}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$/;
var IDP_PROJECT_ID = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
var GOOGLE_ID = /^[0-9]{6,20}-[a-z0-9]{8,64}\.apps\.googleusercontent\.com$/;
function parseCloudProfile(env) {
  const url3 = env["ORCIE_CLOUD_URL"], rootX = env["ORCIE_CLOUD_ROOT_PUBLIC"], relay = env["ORCIE_RELAY_URL"], gid = env["ORCIE_GOOGLE_CLIENT_ID"], domain = env["ORCIE_NAME_DOMAIN"], idp = env["ORCIE_IDP_PROJECT"];
  if (url3 === void 0 && rootX === void 0 && relay === void 0 && gid === void 0 && domain === void 0 && idp === void 0) return void 0;
  if (url3 === void 0 || rootX === void 0 || domain === void 0) throw new Error("ORCIE_CLOUD_URL, ORCIE_CLOUD_ROOT_PUBLIC and ORCIE_NAME_DOMAIN must be set together (and ORCIE_RELAY_URL / ORCIE_GOOGLE_CLIENT_ID only with them)");
  const origin = (v, name2, httpLoopback) => {
    const u = v.replace(/\/+$/, "");
    if (!HTTPS_ORIGIN.test(u) && !(httpLoopback && LOOPBACK_HTTP.test(u))) throw new Error(`${name2} must be an https origin such as https://cloud.example.org${httpLoopback ? " (http only on 127.0.0.1 or localhost)" : ""}`);
    const port = /:(\d+)$/.exec(u)?.[1];
    if (port !== void 0 && Number(port) > 65535) throw new Error(`${name2}: bad port`);
    return u;
  };
  if (!/^[A-Za-z0-9_-]{43}$/.test(rootX)) throw new Error("ORCIE_CLOUD_ROOT_PUBLIC must be a base64url Ed25519 public key (43 characters)");
  if (!DOMAIN.test(domain)) throw new Error("ORCIE_NAME_DOMAIN must be a lower-case DNS domain such as user.example.org");
  if (gid !== void 0 && !GOOGLE_ID.test(gid)) throw new Error("ORCIE_GOOGLE_CLIENT_ID is not a Google OAuth client id");
  if (idp !== void 0 && !IDP_PROJECT_ID.test(idp)) throw new Error("ORCIE_IDP_PROJECT is not an Identity Platform project id");
  let root2;
  try {
    root2 = createPublicKey5({ key: { kty: "OKP", crv: "Ed25519", x: rootX }, format: "jwk" });
  } catch {
    throw new Error("ORCIE_CLOUD_ROOT_PUBLIC is not an Ed25519 public key");
  }
  return { cloud: origin(url3, "ORCIE_CLOUD_URL", true), root: root2, nameDomain: domain, ...relay !== void 0 ? { relay: origin(relay, "ORCIE_RELAY_URL", false) } : {}, ...gid !== void 0 ? { googleClientId: gid } : {}, ...idp !== void 0 ? { idpProject: idp } : {} };
}

// packages/server/src/cli/vault-leaks.ts
import { readdirSync as readdirSync2, readFileSync as readFileSync9, lstatSync as lstatSync3 } from "node:fs";
import { join as join14, relative as relative3, sep } from "node:path";

// packages/server/src/adapters/sqlite-vault.ts
import { createRequire as createRequire2 } from "node:module";
import { chmodSync as chmodSync6, existsSync as existsSync11, mkdirSync as mkdirSync10 } from "node:fs";
import { join as join13 } from "node:path";
import { createCipheriv, createDecipheriv, randomBytes as randomBytes7 } from "node:crypto";
var { DatabaseSync: DatabaseSync2 } = createRequire2(import.meta.url)("node:sqlite");
var VaultRefused = class extends Error {
  constructor(code) {
    super(code);
    this.code = code;
    this.name = "VaultRefused";
  }
  code;
};
var VaultUnavailable = class extends Error {
  constructor(message) {
    super(message);
    this.name = "VaultUnavailable";
  }
};
var VAULT_ID_MISSING = "vault id missing while entries exist; restore the data folder";
var VAULT_FP_MISSING = "vault key fingerprint missing while entries exist; restore the data folder";
var VAULT_KEY_CHANGED = "the server key is not the one the vault was sealed with; restore the server key";
var VAULT_ENTRY_UNREADABLE = "a vault entry could not be decrypted";
var SERVICE = /^[A-Za-z0-9][A-Za-z0-9 ._@+-]{0,63}$/;
var URL_RE = /^https:\/\/[^\s/@?#]{1,253}(\/.*)?$/;
var SEAL_VERSION = "v1";
var aad = (vaultId, entryId) => Buffer.from(`orcie/vault/${SEAL_VERSION}\0${vaultId}\0${entryId}`, "utf8");
function sealSecret(key, vaultId, entryId, secret) {
  const iv = randomBytes7(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(aad(vaultId, entryId));
  const body = Buffer.concat([c.update(secret, "utf8"), c.final()]);
  return [SEAL_VERSION, iv.toString("base64"), c.getAuthTag().toString("base64"), body.toString("base64")].join(".");
}
function openSecret(key, vaultId, entryId, sealed) {
  try {
    const parts = sealed.split(".");
    if (parts.length !== 4 || parts[0] !== SEAL_VERSION) throw new Error();
    const [iv, tag, body] = parts.slice(1).map((p) => Buffer.from(p, "base64"));
    if (iv.length !== 12 || tag.length !== 16) throw new Error();
    const d = createDecipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
    d.setAAD(aad(vaultId, entryId));
    d.setAuthTag(tag);
    return Buffer.concat([d.update(body), d.final()]).toString("utf8");
  } catch {
    throw new VaultUnavailable(VAULT_ENTRY_UNREADABLE);
  }
}
var newEntryId = () => "v_" + randomBytes7(12).toString("base64url");
var serviceKey = (service) => service.toLowerCase();
function plusTagBase(requested) {
  const m = /^([^@+\s]+)\+([^@+\s]+)@([^@\s]+)$/.exec(requested);
  return m ? `${m[1]}@${m[3]}` : void 0;
}
var vaultDbPath = (dataDir2) => join13(dataDir2, "vault.db");
function lockDown(dataDir2) {
  for (const f of [vaultDbPath(dataDir2), `${vaultDbPath(dataDir2)}-wal`, `${vaultDbPath(dataDir2)}-shm`, `${vaultDbPath(dataDir2)}-journal`]) {
    if (existsSync11(f)) chmodSync6(f, 384);
  }
}
var prefixList = (raw) => {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter(isAgentPrefix) : [];
  } catch {
    return [];
  }
};
var cleanPrefixes = (v) => {
  if (v === void 0) return [];
  if (!Array.isArray(v) || v.length > 100 || !v.every(isAgentPrefix)) return void 0;
  return [...new Set(v.map((p) => p.trim()))];
};
function openSqliteVault(opts) {
  const { dataDir: dataDir2, workspaceId: workspaceId2 } = opts;
  const now = () => (opts.now ? opts.now() : /* @__PURE__ */ new Date()).toISOString();
  mkdirSync10(dataDir2, { recursive: true, mode: 448 });
  const path = vaultDbPath(dataDir2);
  const oldUmask = process.umask(63);
  let db;
  let setupDone;
  try {
    db = new DatabaseSync2(path);
    setupDone = beginSetup(db);
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA secure_delete = ON;
      CREATE TABLE IF NOT EXISTS vault_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS vault_entries (
        id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, service TEXT NOT NULL, service_lc TEXT NOT NULL, account TEXT NOT NULL,
        url TEXT, secret_enc TEXT NOT NULL, short INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
        UNIQUE (workspace_id, service_lc));
      CREATE TABLE IF NOT EXISTS vault_grants (
        entry_id TEXT NOT NULL REFERENCES vault_entries(id) ON DELETE CASCADE, agent_id TEXT NOT NULL, PRIMARY KEY (entry_id, agent_id));
      PRAGMA foreign_keys = ON;
    `);
    const cols = new Set(db.prepare("PRAGMA table_info(vault_entries)").all().map((c) => c.name));
    if (!cols.has("kind")) db.exec("ALTER TABLE vault_entries ADD COLUMN kind TEXT NOT NULL DEFAULT 'login'");
    if (!cols.has("host")) db.exec("ALTER TABLE vault_entries ADD COLUMN host TEXT");
    if (!cols.has("access")) db.exec("ALTER TABLE vault_entries ADD COLUMN access TEXT");
    if (!cols.has("grant_prefixes")) db.exec("ALTER TABLE vault_entries ADD COLUMN grant_prefixes TEXT NOT NULL DEFAULT '[]'");
    if (!cols.has("exclude_prefixes")) db.exec("ALTER TABLE vault_entries ADD COLUMN exclude_prefixes TEXT NOT NULL DEFAULT '[]'");
    if (!cols.has("last_used_at")) db.exec("ALTER TABLE vault_entries ADD COLUMN last_used_at TEXT");
    if (!cols.has("last_used_by")) db.exec("ALTER TABLE vault_entries ADD COLUMN last_used_by TEXT");
    if (!cols.has("allow_api")) db.exec("ALTER TABLE vault_entries ADD COLUMN allow_api INTEGER NOT NULL DEFAULT 0");
    if (!cols.has("repo_scope")) db.exec("ALTER TABLE vault_entries ADD COLUMN repo_scope TEXT");
    if (!cols.has("allow_unscoped")) db.exec("ALTER TABLE vault_entries ADD COLUMN allow_unscoped INTEGER NOT NULL DEFAULT 0");
    if (!cols.has("unscoped_agents")) db.exec("ALTER TABLE vault_entries ADD COLUMN unscoped_agents TEXT NOT NULL DEFAULT '[]'");
  } finally {
    process.umask(oldUmask);
  }
  lockDown(dataDir2);
  const q = (sql) => db.prepare(sql);
  const tx = (f) => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const r = f();
      db.exec("COMMIT");
      return r;
    } catch (e) {
      try {
        db.exec("ROLLBACK");
      } catch {
      }
      throw e;
    }
  };
  const meta = (k) => q("SELECT v FROM vault_meta WHERE k=?").get(k)?.v;
  const entryCount = () => Number(q("SELECT COUNT(*) AS n FROM vault_entries").get().n);
  let vaultId = meta("vault_id");
  if (!vaultId) {
    if (entryCount() > 0) {
      db.close();
      throw new VaultUnavailable(VAULT_ID_MISSING);
    }
    vaultId = randomBytes7(16).toString("hex");
    q("INSERT INTO vault_meta (k, v) VALUES ('vault_id', ?)").run(vaultId);
  }
  let sealKey;
  const key = () => {
    if (sealKey) return sealKey;
    const k = opts.serverKey.load(true);
    if (!k) throw new VaultUnavailable(VAULT_KEY_CHANGED);
    const fp = keyFingerprint(k), stored = meta("key_fp");
    if (stored && stored !== fp) throw new VaultUnavailable(VAULT_KEY_CHANGED);
    if (!stored) q("INSERT INTO vault_meta (k, v) VALUES ('key_fp', ?)").run(fp);
    return sealKey = derive(k, "vault");
  };
  if (entryCount() > 0 && !meta("key_fp")) {
    db.close();
    throw new VaultUnavailable(VAULT_FP_MISSING);
  }
  if (entryCount() > 0) {
    try {
      key();
    } catch (e) {
      db.close();
      throw e;
    }
  }
  lockDown(dataDir2);
  const grantsOf = (id) => q("SELECT agent_id FROM vault_grants WHERE entry_id=? ORDER BY agent_id").all(id).map((r) => r.agent_id);
  const coveredOf = (r) => {
    if (r.kind !== "code_host" || Number(r.allow_unscoped) !== 1) return [];
    try {
      const l = JSON.parse(r.unscoped_agents);
      return Array.isArray(l) ? l.filter((a) => typeof a === "string") : [];
    } catch {
      return [];
    }
  };
  const view = (r) => {
    const code = r.kind === "code_host";
    return {
      id: r.id,
      service: r.service,
      account: r.account,
      ...r.url ? { url: r.url } : {},
      grantedTo: grantsOf(r.id),
      short: Number(r.short) === 1,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      kind: code ? "code_host" : "login",
      ...code && r.host ? { host: r.host } : {},
      ...code ? { access: r.access === "write" ? "write" : "read", allowApi: Number(r.allow_api) === 1 } : {},
      ...code && r.repo_scope ? { repoScope: r.repo_scope } : {},
      ...code && Number(r.allow_unscoped) === 1 ? { allowUnscoped: true } : {},
      unscopedAgents: coveredOf(r),
      grantPrefixes: code ? prefixList(r.grant_prefixes) : [],
      excludePrefixes: code ? prefixList(r.exclude_prefixes) : [],
      ...r.last_used_at && r.last_used_by ? { lastUsedAt: r.last_used_at, lastUsedBy: r.last_used_by } : {}
    };
  };
  const COLS = "id, service, account, url, short, created_at, updated_at, kind, host, access, grant_prefixes, exclude_prefixes, last_used_at, last_used_by, allow_api, repo_scope, allow_unscoped, unscoped_agents";
  const row = (id) => q(`SELECT ${COLS} FROM vault_entries WHERE workspace_id=? AND id=?`).get(workspaceId2, id);
  const must = (id) => {
    const r = row(id);
    if (!r) throw new VaultRefused("not_found");
    return r;
  };
  const text = (v, max = 512) => typeof v === "string" && v.length > 0 && v.length <= max && !/[\0\r\n]/.test(v);
  setupDone();
  return {
    list() {
      return q(`SELECT ${COLS} FROM vault_entries WHERE workspace_id=? ORDER BY service_lc`).all(workspaceId2).map(view);
    },
    get(id) {
      const r = row(id);
      return r ? view(r) : void 0;
    },
    create(e) {
      const code = e?.kind === "code_host";
      if (e && e.kind !== void 0 && e.kind !== "login" && !code) throw new VaultRefused("bad_request");
      if (e && code && (!isCodeHost(e.host) || e.url !== void 0 || e.access !== void 0 && e.access !== "read" && e.access !== "write")) throw new VaultRefused("bad_request");
      if (e && !code && (e.host !== void 0 || e.access !== void 0 || e.allowApi !== void 0 || e.repoScope !== void 0)) throw new VaultRefused("bad_request");
      const scope = e?.repoScope === void 0 ? void 0 : codeHostRepoPath(e.repoScope);
      if (e && e.repoScope !== void 0 && scope === void 0) throw new VaultRefused("bad_request");
      if (e && e.allowApi !== void 0 && typeof e.allowApi !== "boolean") throw new VaultRefused("bad_request");
      if (e && code && (e.account === void 0 || e.account === "")) e = { ...e, account: codeHostDefaultAccount(typeof e.secret === "string" ? e.secret : "") };
      if (e && code && typeof e.secret === "string" && e.secret.length > 0 && !codeHostSecretOk(e.host, e.secret)) throw new VaultRefused("not_a_token");
      if (!e || !SERVICE.test(e.service ?? "") || !text(e.account) || typeof e.secret !== "string" || e.secret.length === 0 || e.secret.length > VAULT_SECRET_MAX || e.url !== void 0 && !URL_RE.test(e.url)) throw new VaultRefused("bad_request");
      const k = key();
      return tx(() => {
        if (q("SELECT 1 FROM vault_entries WHERE workspace_id=? AND service_lc=?").get(workspaceId2, serviceKey(e.service))) throw new VaultRefused("duplicate_service");
        const id = newEntryId(), at = now();
        q("INSERT INTO vault_entries (id, workspace_id, service, service_lc, account, url, secret_enc, short, created_at, updated_at, kind, host, access, allow_api, repo_scope) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(
          id,
          workspaceId2,
          e.service,
          serviceKey(e.service),
          e.account,
          e.url ?? null,
          sealSecret(k, vaultId, id, e.secret),
          e.secret.length < VAULT_MIN_GRANTABLE ? 1 : 0,
          at,
          at,
          code ? "code_host" : "login",
          code ? e.host : null,
          code ? e.access ?? "read" : null,
          code && e.allowApi === true ? 1 : 0,
          code ? scope ?? null : null
        );
        lockDown(dataDir2);
        return view(must(id));
      });
    },
    update(id, p) {
      if (!p || p.account !== void 0 && !text(p.account) || p.secret !== void 0 && (typeof p.secret !== "string" || p.secret.length === 0 || p.secret.length > VAULT_SECRET_MAX) || p.url !== void 0 && p.url !== "" && !URL_RE.test(p.url)) throw new VaultRefused("bad_request");
      if (p.access !== void 0 && p.access !== "read" && p.access !== "write") throw new VaultRefused("bad_request");
      if (p.allowApi !== void 0 && typeof p.allowApi !== "boolean") throw new VaultRefused("bad_request");
      const scope = p.repoScope === void 0 || p.repoScope === "" ? void 0 : codeHostRepoPath(p.repoScope);
      if (p.repoScope !== void 0 && p.repoScope !== "" && scope === void 0) throw new VaultRefused("bad_request");
      const k = p.secret !== void 0 ? key() : void 0;
      return tx(() => {
        const r = must(id);
        if ((p.access !== void 0 || p.allowApi !== void 0 || p.repoScope !== void 0) && r.kind !== "code_host") throw new VaultRefused("bad_request");
        if (p.url !== void 0 && p.url !== "" && r.kind === "code_host") throw new VaultRefused("bad_request");
        if (p.secret !== void 0 && r.kind === "code_host" && !codeHostSecretOk(r.host ?? "", p.secret)) throw new VaultRefused("not_a_token");
        if (p.secret !== void 0 && p.secret.length < VAULT_MIN_GRANTABLE && (grantsOf(id).length > 0 || prefixList(r.grant_prefixes).length > 0)) throw new VaultRefused("secret_too_short");
        const at = now();
        if (p.account !== void 0) q("UPDATE vault_entries SET account=? WHERE id=?").run(p.account, id);
        if (p.url !== void 0) q("UPDATE vault_entries SET url=? WHERE id=?").run(p.url === "" ? null : p.url, id);
        if (p.access !== void 0) q("UPDATE vault_entries SET access=? WHERE id=?").run(p.access, id);
        if (p.allowApi !== void 0) q("UPDATE vault_entries SET allow_api=? WHERE id=?").run(p.allowApi ? 1 : 0, id);
        if (p.repoScope !== void 0) q("UPDATE vault_entries SET repo_scope=? WHERE id=?").run(scope ?? null, id);
        if (p.secret !== void 0) q("UPDATE vault_entries SET allow_unscoped=0, unscoped_agents='[]' WHERE id=?").run(id);
        if (p.secret !== void 0) q("UPDATE vault_entries SET secret_enc=?, short=? WHERE id=?").run(sealSecret(k, vaultId, id, p.secret), p.secret.length < VAULT_MIN_GRANTABLE ? 1 : 0, id);
        q("UPDATE vault_entries SET updated_at=? WHERE id=?").run(at, r.id);
        return view(must(id));
      });
    },
    remove(id) {
      tx(() => {
        must(id);
        q("DELETE FROM vault_grants WHERE entry_id=?").run(id);
        q("DELETE FROM vault_entries WHERE id=?").run(id);
      });
    },
    setGrants(id, agentIds, prefixes) {
      if (!Array.isArray(agentIds) || agentIds.some((a) => !text(a, 128))) throw new VaultRefused("bad_request");
      const grantP = cleanPrefixes(prefixes?.grantPrefixes), excludeP = cleanPrefixes(prefixes?.excludePrefixes);
      if (grantP === void 0 || excludeP === void 0) throw new VaultRefused("bad_request");
      if (prefixes?.allowUnscoped !== void 0 && typeof prefixes.allowUnscoped !== "boolean") throw new VaultRefused("bad_request");
      const unscoped = prefixes?.allowUnscoped === true;
      const covered = prefixes?.unscopedAgents ?? [];
      if (!Array.isArray(covered) || covered.some((a) => !text(a, 128)) || covered.length > 0 && !unscoped) throw new VaultRefused("bad_request");
      return tx(() => {
        const r = must(id);
        const ids = [...new Set(agentIds)];
        if (r.kind !== "code_host" && (grantP.length > 0 || excludeP.length > 0 || unscoped)) throw new VaultRefused("bad_request");
        if ((ids.length > 0 || grantP.length > 0) && Number(r.short) === 1) throw new VaultRefused("secret_too_short");
        q("DELETE FROM vault_grants WHERE entry_id=?").run(id);
        for (const a of ids) q("INSERT INTO vault_grants (entry_id, agent_id) VALUES (?, ?)").run(id, a);
        if (r.kind === "code_host") q("UPDATE vault_entries SET grant_prefixes=?, exclude_prefixes=?, allow_unscoped=?, unscoped_agents=? WHERE id=?").run(JSON.stringify(grantP), JSON.stringify(excludeP), unscoped ? 1 : 0, JSON.stringify([...new Set(covered)].sort()), id);
        return view(must(id));
      });
    },
    removeAgentGrants(agentId) {
      return Number(q("DELETE FROM vault_grants WHERE agent_id=? AND entry_id IN (SELECT id FROM vault_entries WHERE workspace_id=?)").run(agentId, workspaceId2).changes);
    },
    grantedTo(agentId) {
      return q(`SELECT ${COLS.split(", ").map((c) => "e." + c).join(", ")} FROM vault_entries e JOIN vault_grants g ON g.entry_id=e.id WHERE e.workspace_id=? AND g.agent_id=? AND e.kind='login' ORDER BY e.service_lc`).all(workspaceId2, agentId).map(view);
    },
    grantedEntry(agentId, service) {
      if (typeof service !== "string" || service.length === 0 || service.length > 256) return void 0;
      const find = (name2) => q(`SELECT ${COLS.split(", ").map((c) => "e." + c).join(", ")} FROM vault_entries e JOIN vault_grants g ON g.entry_id=e.id WHERE e.workspace_id=? AND g.agent_id=? AND e.kind='login' AND e.service_lc=?`).all(workspaceId2, agentId, serviceKey(name2));
      let rows = find(service);
      if (rows.length === 0) {
        const base = plusTagBase(service);
        if (base !== void 0) rows = find(base);
      }
      return rows.length === 1 ? view(rows[0]) : void 0;
    },
    unscopedAgents(id) {
      const r = row(id);
      return r ? coveredOf(r) : [];
    },
    codeHostEntries(host) {
      if (!isCodeHost(host)) return [];
      return q(`SELECT ${COLS} FROM vault_entries WHERE workspace_id=? AND kind='code_host' AND host=? ORDER BY service_lc`).all(workspaceId2, host).map(view);
    },
    markUsed(id, agentId) {
      q("UPDATE vault_entries SET last_used_at=?, last_used_by=? WHERE workspace_id=? AND id=?").run(now(), agentId, workspaceId2, id);
    },
    secretFor(id) {
      const r = q("SELECT secret_enc FROM vault_entries WHERE workspace_id=? AND id=?").get(workspaceId2, id);
      if (!r) throw new VaultRefused("not_found");
      return openSecret(key(), vaultId, id, r.secret_enc);
    },
    redactionSecrets(agentId) {
      const rows = q("SELECT e.id, e.service, e.secret_enc, EXISTS (SELECT 1 FROM vault_grants g WHERE g.entry_id=e.id AND g.agent_id=?) AS granted FROM vault_entries e WHERE e.workspace_id=? AND e.short=0").all(agentId, workspaceId2);
      const out = [];
      for (const r of rows) {
        try {
          out.push({ service: r.service, secret: openSecret(key(), vaultId, r.id, r.secret_enc), granted: Number(r.granted) === 1 });
        } catch {
        }
      }
      return out;
    },
    close() {
      db.close();
    }
  };
}

// packages/server/src/cli/vault-leaks.ts
var MAX_FILE = 256 * 1024 * 1024;
var inBrowserProfile = (rel) => rel.split(sep)[0] === "browser";
function scanForSecrets(dir, secrets) {
  const needles = secrets.filter((s) => s.length >= 8).flatMap((s, i) => [{ i, b: Buffer.from(s, "utf8") }, { i, b: Buffer.from(s, "utf16le") }]);
  let files = 0, skipped = 0;
  const hits = [], profileHits = [];
  const walk = (d) => {
    let names;
    try {
      names = readdirSync2(d);
    } catch {
      skipped++;
      return;
    }
    for (const n2 of names) {
      const p = join14(d, n2);
      let st;
      try {
        st = lstatSync3(p);
      } catch {
        skipped++;
        continue;
      }
      if (st.isDirectory()) {
        walk(p);
        continue;
      }
      if (!st.isFile()) continue;
      if (st.size > MAX_FILE) {
        skipped++;
        continue;
      }
      let buf;
      try {
        buf = readFileSync9(p);
      } catch {
        skipped++;
        continue;
      }
      const rel = relative3(dir, p);
      const found = /* @__PURE__ */ new Set();
      for (const { i, b } of needles) if (!found.has(i) && buf.includes(b)) found.add(i);
      if (inBrowserProfile(rel)) {
        if (found.size) profileHits.push({ path: rel, secrets: found.size });
      } else {
        files++;
        if (found.size) hits.push({ path: rel, secrets: found.size });
      }
    }
  };
  walk(dir);
  return { files, hits, profileHits, skipped };
}
function vaultLeaks(d, env = process.env) {
  let secrets;
  try {
    const key = openServerKey({ dataDir: d.dataDir, ...env["ORCIE_SERVER_KEY"] ? { envKey: env["ORCIE_SERVER_KEY"] } : {} });
    const vault = openSqliteVault({ dataDir: d.dataDir, workspaceId: d.workspaceId, serverKey: key });
    try {
      secrets = [];
      for (const e of vault.list()) {
        try {
          secrets.push(vault.secretFor(e.id));
        } catch {
        }
      }
    } finally {
      vault.close();
    }
  } catch (e) {
    d.log(`Vault leak check: could not open the vault (${e instanceof Error ? e.message : "error"}).`);
    return 2;
  }
  const usable = secrets.filter((s) => s.length >= 8).length;
  if (usable === 0) {
    d.log("Vault leak check: no vault password of 8 or more characters to look for.");
    return 0;
  }
  const r = scanForSecrets(d.dataDir, secrets);
  d.log(`Vault leak check: ${usable} password(s) searched for in ${r.files} file(s) of ${d.dataDir}${r.skipped ? ` (${r.skipped} skipped: too big or unreadable)` : ""}.`);
  if (r.hits.length === 0) d.log("  Outside the browser profiles: none found.");
  else for (const h of r.hits) d.log(`  FOUND: ${h.path} holds ${h.secrets} vault password(s) in plain text.`);
  d.log(r.profileHits.length === 0 ? "  Browser profiles: none found." : `  Browser profiles: ${r.profileHits.length} file(s) hold a vault password (Chrome's own password store may keep one after a sign-in).`);
  return r.hits.length ? 1 : 0;
}

// packages/server/src/cli/fleet.ts
import { existsSync as existsSync13, readFileSync as readFileSync10, statSync as statSync6 } from "node:fs";
import { join as join16 } from "node:path";

// packages/server/src/cli/member-reach.ts
import { existsSync as existsSync12 } from "node:fs";
import { createRequire as createRequire3 } from "node:module";
import { join as join15 } from "node:path";
var { DatabaseSync: DatabaseSync3 } = createRequire3(import.meta.url)("node:sqlite");
function memberReach(dataDir2, workspaceId2) {
  const file = join15(dataDir2, "orcie.db");
  if (!existsSync12(file)) return void 0;
  let db;
  try {
    db = new DatabaseSync3(file, { readOnly: true });
    const rows = db.prepare(`
      SELECT g.target_id AS room, p.id AS person FROM people p
      JOIN people_grants g ON g.workspace_id = p.workspace_id AND g.person_id = p.id AND g.kind = 'room'
      JOIN room_members m ON m.workspace_id = p.workspace_id AND m.room_id = g.target_id
      WHERE p.workspace_id = ? AND p.role = 'member' AND p.state = 'approved' AND p.can_send = 1
        AND NOT EXISTS (SELECT 1 FROM people_grants a WHERE a.workspace_id = p.workspace_id AND a.person_id = p.id AND a.kind = 'agent' AND a.target_id = m.agent_id)
    `).all(workspaceId2);
    return { rooms: new Set(rows.map((r) => r.room)).size, members: new Set(rows.map((r) => r.person)).size };
  } catch {
    return void 0;
  } finally {
    db?.close();
  }
}
function memberReachLine(r) {
  if (r.rooms === 0) return { name: "Member reach", level: "ok", detail: "no member reaches an agent they weren't given" };
  return {
    name: "Member reach",
    level: "warn",
    detail: `in ${r.rooms} room${r.rooms === 1 ? "" : "s"}, ${r.members} member${r.members === 1 ? "" : "s"} can now ask agents they weren't given (every agent in a member's rooms answers them)`,
    fix: "Check who can send in those rooms on the People page; take a room away or turn off sending if they shouldn't reach its agents."
  };
}

// packages/server/src/cli/fleet.ts
var DOCKER_DESKTOP_ISOLATION_NOTE = "With Docker Desktop the agent's browser runs in its own locked-down container. Orcie's own VM (Colima) adds one more system security layer (AppArmor) that Docker Desktop doesn't have.";
var WINDOWS_ISOLATION_NOTE = "On Windows the agent's browser runs in its own locked-down container. macOS and Linux add one more system security layer (AppArmor) that Windows doesn't have.";
var url2 = (port) => `http://127.0.0.1:${port}`;
var serviceToken = (d) => {
  try {
    return readFileSync10(join16(d.dataDir, "service-token"), "utf8").trim();
  } catch {
    return "";
  }
};
var BUSY_STATUSES = ["working", "browsing", "queued"];
async function logs(d, o = {}) {
  const f = logFile(d);
  if (!existsSync13(f)) {
    d.log(`No server log yet in ${d.dataDir}. Start Orcie with \`orcie up\`.`);
    return 1;
  }
  const n2 = String(Math.max(1, Math.min(1e4, Math.floor(o.lines ?? 100))));
  const r = await d.run("tail", [...o.follow ? ["-F"] : [], "-n", n2, f], { inherit: true });
  return r.code === 0 ? 0 : 1;
}
async function fleet(d, port) {
  return (await fleetOf(d, port))?.agents;
}
async function fleetOf(d, port, o = {}) {
  const token = serviceToken(d);
  if (!token) return void 0;
  const r = await d.get(`${url2(port)}/api/fleet${[o.vm ? "vm=1" : "", o.reach ? "reach=1" : ""].filter(Boolean).map((q, i) => (i ? "&" : "?") + q).join("")}`, { authorization: `Bearer ${token}` });
  if (r?.status !== 200) return void 0;
  const b = r.body;
  const lanHttps = serverRow(b.lanHttps), vm = serverRow(b.vm);
  const reach = Array.isArray(b.reach) ? b.reach.map(serverRow).filter((r2) => !!r2) : [];
  return Array.isArray(b.agents) ? { hostBlock: b.hostBlock === true, agents: b.agents, ...lanHttps ? { lanHttps } : {}, ...vm ? { vm } : {}, ...reach.length ? { reach } : {} } : void 0;
}
function serverRow(v) {
  if (!v || typeof v !== "object") return void 0;
  const c = v;
  if (typeof c["name"] !== "string" || typeof c["detail"] !== "string" || !["ok", "warn", "fail"].includes(c["level"])) return void 0;
  return { name: c["name"], level: c["level"], detail: c["detail"], ...typeof c["fix"] === "string" ? { fix: c["fix"] } : {} };
}
async function restart(d, o = {}) {
  const s = readSettings(d);
  if (!s) {
    d.log("Not set up yet. Run `orcie setup` first.");
    return 1;
  }
  const st = await status(d);
  if (st.running && !o.now) {
    const waitMs = o.waitMs ?? DRAIN_TIMEOUT_MS, pollMs = o.pollMs ?? 2e3;
    const took = {};
    await drainServer(d, waitMs, took);
    let waited = 0, said = -1;
    while (!took.drained) {
      const agents = await fleet(d, s.port);
      if (!agents) {
        d.log("Couldn't ask the server which agents are working; restarting anyway.");
        break;
      }
      const busy = agents.filter((a) => BUSY_STATUSES.includes(a.status));
      if (busy.length === 0) break;
      const names = busy.map((a) => a.name).join(", ");
      if (waited >= waitMs) {
        d.log(`Still working after ${Math.round(waitMs / 1e3)} s: ${names}. Restarting anyway; each cut turn is retried once after the restart.`);
        break;
      }
      if (said < 0 || waited - said >= 15e3) {
        d.log(`Waiting for ${names} to finish (up to ${Math.round((waitMs - waited) / 1e3)} s more)...`);
        said = waited;
      }
      await d.sleep(pollMs);
      waited += pollMs;
    }
    const r = await down(d, void 0, { restart: true }).catch(async (e) => {
      await endDrain(d);
      throw e;
    });
    if (r !== 0) {
      await endDrain(d);
      return r;
    }
    return up(d);
  }
  if (st.running) {
    const r = await down(d, void 0, { restart: true });
    if (r !== 0) return r;
  }
  return up(d);
}
async function recreate(d, o) {
  const s = readSettings(d);
  if (!s) {
    d.log("Not set up yet. Run `orcie setup` first.");
    return 1;
  }
  if (o.agent === void 0 === (o.all !== true)) {
    d.log("Name one agent, or give --all.");
    return 1;
  }
  if (!(await status(d)).running) {
    d.log(`Orcie is not running on port ${s.port}. Run \`orcie up\` first.`);
    return 1;
  }
  const token = serviceToken(d);
  if (!o.now) {
    const agents = await fleet(d, s.port);
    if (!agents) {
      d.log("Couldn't ask the server which agents are working.");
      return 1;
    }
    const want = o.agent?.trim().toLowerCase();
    const busy = agents.filter((a) => (want === void 0 || a.name.toLowerCase() === want) && BUSY_STATUSES.includes(a.status));
    if (busy.length) {
      d.log(`${busy.map((a) => a.name).join(", ")} ${busy.length === 1 ? "is" : "are"} working. Try again when idle, or add --now to stop the turn.`);
      return 1;
    }
  }
  const r = await d.post(`${url2(s.port)}/api/fleet/recreate`, { authorization: `Bearer ${token}` }, { json: o.all ? { all: true } : { agent: o.agent }, timeoutMs: 6e5 });
  if (!r) {
    d.log("The server did not answer.");
    return 1;
  }
  if (r.status === 404) {
    d.log(`No agent named "${o.agent}" has a container.`);
    return 1;
  }
  const b = r.body;
  if (r.status !== 200 && r.status !== 503) {
    d.log(`The server refused (${r.status}).`);
    return 1;
  }
  if (b?.recreated?.length) d.log(`Recreated on the same storage: ${b.recreated.join(", ")}.`);
  else if (!b?.failed?.length) d.log("No agent has a container to recreate.");
  if (b?.failed?.length) {
    d.log(`Could not recreate: ${b.failed.join(", ")}. See \`orcie logs\`.`);
    return 1;
  }
  return 0;
}
async function disconnect(d) {
  const s = readSettings(d);
  if (!s) {
    d.log("Not set up yet. Nothing to disconnect.");
    return 1;
  }
  if (!(await status(d)).running) {
    d.log(`Orcie is not running on port ${s.port}. Run \`orcie up\` first.`);
    return 1;
  }
  const token = serviceToken(d);
  const r = token ? await d.post(`${url2(s.port)}/api/cloud/device/disconnect`, { authorization: `Bearer ${token}` }) : void 0;
  if (!r) {
    d.log("The server did not answer.");
    return 1;
  }
  const b = r.body ?? {};
  if (r.status === 409 && b.code === "not_registered") {
    d.log("This Orcie isn't linked to an Automapal account. Nothing changed.");
    return 0;
  }
  if (r.status === 409 && b.code === "public_fixed") {
    d.log("This Orcie has a fixed public address, set where it was installed, so it can't be disconnected here.");
    return 1;
  }
  if (r.status !== 200) {
    d.log(`The server refused (${r.status}).`);
    return 1;
  }
  d.log(b.cloud === "pending" ? "Disconnected: the cloud address and its sign-ins stopped working now. Orcie keeps telling the cloud in the background. Run `sudo orcie connect` to link the right account." : "Disconnected: the cloud address and its sign-ins stopped working, and the cloud released the name. Run `sudo orcie connect` to link the right account.");
  return 0;
}
async function doctor(d) {
  const out = [];
  const add = (c) => out.push(c);
  const s = readSettings(d);
  const os = d.os ?? process.platform;
  let serverBlock = false;
  const desktop = s?.mode === "docker" && isDockerDesktop(os, os === "darwin" ? (await d.run("docker", ["info", "--format", "{{.OperatingSystem}}"]).catch(() => ({ code: 1, stdout: "", stderr: "" }))).stdout : void 0);
  if (!s) {
    add({ name: "Set up", level: "fail", detail: `no settings in ${d.dataDir}`, fix: "Run `orcie setup`." });
  } else {
    add({ name: "Set up", level: "ok", detail: `${s.mode === "fake" ? "fake provider" : "real agents in containers"}, port ${s.port}` });
    for (const c of await checkPrerequisites(d, s.mode)) {
      add({ name: c.name, level: c.ok ? "ok" : c.required ? "fail" : "warn", detail: c.detail, ...c.ok ? {} : { fix: c.fix } });
    }
    if (d.prebuilt && os === "linux" && d.npmBin) {
      const npm = await d.run(d.npmBin, ["--version"]).catch(() => ({ code: 127, stdout: "", stderr: "" }));
      add(npm.code === 0 ? { name: "Bundled npm", level: "ok", detail: `version ${npm.stdout.trim().split("\n")[0] || "unknown"}` } : { name: "Bundled npm", level: "warn", detail: "Orcie's bundled npm is missing or does not run", fix: "Reinstall Orcie with its installer to restore its bundled Node.js and npm. Server setup and Claude sign-in do not need a system npm or Claude CLI." });
    }
    const st = await status(d);
    if (!st.running) add({ name: "Server", level: "fail", detail: `not running on port ${s.port}`, fix: "Run `orcie up`." });
    else {
      add({ name: "Server", level: "ok", detail: `running at ${url2(s.port)}${st.pid ? ` (pid ${st.pid})` : ""}` });
      if (d.buildId && st.build !== d.buildId) {
        add({ name: "Server build", level: "fail", detail: `running ${st.build ?? "an unknown build"}, installed ${d.buildId}`, fix: "Run `orcie up` (it restarts on the new build)." });
      }
      const f = await fleetOf(d, s.port, { vm: true, reach: true });
      const agents = f?.agents;
      serverBlock = f?.hostBlock === true;
      if (f?.lanHttps) add(f.lanHttps);
      if (f?.vm) add(f.vm);
      for (const r of f?.reach ?? []) add(r);
      if (agents) {
        const bad = agents.filter((a) => a.status === "unhealthy" || a.status === "provider_signed_out");
        add(bad.length ? { name: "Agents", level: "warn", detail: bad.map((a) => `${a.name}: ${a.status === "unhealthy" ? "not starting" : "its AI provider is not signed in"}`).join("; "), fix: "See `orcie logs` for why an agent doesn't start; sign in under Settings \u2192 AI providers." } : { name: "Agents", level: "ok", detail: `${agents.length} agent${agents.length === 1 ? "" : "s"}, none stuck` });
        if (!serverBlock && desktop) {
          add({
            name: "Agents and localhost",
            level: "fail",
            detail: "Docker Desktop is running, but the running Orcie isn't blocking agents from this computer (it started before Docker answered, or it's an older build), so agents can reach this computer's localhost",
            fix: "Restart Orcie (`orcie restart`) so every agent is blocked from this computer again."
          });
        } else if (serverBlock) {
          const of = (k) => agents.filter((a) => a.hostBlock === k).map((a) => a.name);
          const [waiting, failed, reachable] = [of("waiting"), of("failed"), of("reachable")];
          const parts = [
            ...reachable.length ? [`could still reach this computer after the host block, so not started: ${reachable.join(", ")}`] : [],
            ...failed.length ? [`the host block couldn't be set, so not started: ${failed.join(", ")}`] : [],
            ...waiting.length ? [`waiting for host block: ${waiting.join(", ")}`] : []
          ];
          add(parts.length === 0 ? { name: "Agents and localhost", level: "ok", detail: "every agent is blocked from this computer before it starts" } : {
            name: "Agents and localhost",
            level: reachable.length || failed.length ? "fail" : "warn",
            detail: parts.join("; "),
            fix: reachable.length || failed.length ? "Update Docker Desktop, then `orcie recreate <agent>`. If it still doesn't start, see `orcie logs`." : "This takes a few seconds per agent; run `orcie doctor` again."
          });
        }
      }
    }
    const reach = memberReach(d.dataDir, d.workspaceId);
    if (reach) add(memberReachLine(reach));
    if (s.mode === "docker") {
      const providers = d.credentials.list("provider");
      add(providers.length ? { name: "AI providers", level: "ok", detail: providers.join(", ") } : { name: "AI providers", level: "fail", detail: "none signed in, so no agent can answer", fix: "Sign in on the page under Settings \u2192 AI providers, or run `orcie provider signin <name>`." });
      if (d.buildId) {
        const img = imagesFor(d.buildId);
        let browserBuilt = false;
        for (const [name2, image, required] of [["Agent image", img.agent, true], ["Browser image", img.browser, false], ...s.geminiImage ? [["Gemini image", img.gemini, false]] : [], ...s.codexImage ? [["Codex (OpenAI) image", img.codex, false]] : []]) {
          const b = await imageBuild(d, image);
          if (image === img.browser) browserBuilt = b !== void 0;
          if (b === d.buildId) add({ name: name2, level: "ok", detail: image });
          else add({ name: name2, level: required ? "fail" : "warn", detail: b ? `${image} is from ${b}` : `${image} is missing`, fix: "Run `orcie up` or `orcie setup`; both rebuild images from another build." });
        }
        if (browserBuilt && desktop) {
          const probe2 = await runProbe((argv) => d.run("docker", argv), ["--read-only", "--cap-drop", "ALL", "--security-opt", "no-new-privileges", "--network", "none", "--entrypoint", "cat", img.browser, "/proc/self/status"]).catch(() => ({ code: 1, stdout: "", stderr: "" }));
          add(probe2.code === 0 && sidecarStatusOk(probe2.stdout) ? { name: "Browser sandbox", level: "ok", detail: os === "win32" ? WINDOWS_ISOLATION_NOTE : DOCKER_DESKTOP_ISOLATION_NOTE } : { name: "Browser sandbox", level: "warn", detail: "Docker didn't confine a test container (seccomp, no-new-privileges, no capabilities), so the agent's browser stays off", fix: os === "win32" ? "Update Docker Desktop and check it uses the WSL 2 engine; then run `orcie doctor` again." : "Update Docker Desktop, then run `orcie doctor` again." });
        } else if (browserBuilt) {
          const probe2 = await runProbe((argv) => d.run("docker", argv), ["--security-opt", "apparmor=orcie-browser", "--entrypoint", "cat", img.browser, "/proc/self/attr/current"]).catch(() => ({ code: 1, stdout: "", stderr: "" }));
          const attr = probe2.stdout.trim();
          add(probe2.code === 0 && attr === "orcie-browser (enforce)" ? { name: "Browser sandbox", level: "ok", detail: "orcie-browser AppArmor profile in enforce" } : { name: "Browser sandbox", level: "warn", detail: probe2.code === 0 ? `runs as ${attr || "unknown"}, not orcie-browser (enforce)` : "the orcie-browser AppArmor profile is not loaded on the Docker host", fix: await browserFix(d) });
        }
        const vm = await currentVm(engineIo(d, false));
        if (vm.kind === "own") {
          const colima = vm.colima;
          const r = await d.run(colima, ["ssh", "-p", COLIMA_PROFILE, "--", "sudo", "iptables", "-S", "DOCKER-USER"], { timeoutMs: 3e4 }).catch(() => ({ code: 1, stdout: "", stderr: "" }));
          const n2 = r.stdout.split("\n").filter((l) => l.includes(`--comment ${GATEWAY_COMMENT}`) && l.includes("-j DROP")).length;
          add(r.code === 0 && n2 === 1 ? { name: "Agents and localhost", level: "ok", detail: "Orcie's VM blocks agents from this computer's localhost" } : { name: "Agents and localhost", level: "warn", detail: "the VM firewall rule isn't set, so agents can reach this computer's localhost", fix: "Run `orcie up` to set it again. Orcie's own pages still need your sign-in." });
        } else {
          if (vm.kind === "shared") {
            const c = readConsent(d.dataDir)[vm.profile];
            add(c === true ? { name: "Browser profile consent", level: "ok", detail: `allowed for your Colima VM "${vm.profile}" (withdraw with \`orcie browser-profile off\`)` } : { name: "Browser profile consent", level: "warn", detail: `${c === false ? "not allowed" : "not asked yet"} for your Colima VM "${vm.profile}", so agents' browsers are off`, fix: "Run `orcie browser-profile on` to allow it." });
          }
          if (!serverBlock && !desktop && readVmHardening(d.dataDir)) add({ name: "Agents and localhost", level: "warn", detail: "Docker here isn't Orcie's own VM, so agents can reach this computer's localhost (their browser can't: its proxy refuses private addresses)", fix: "Orcie's own pages still need your sign-in; keep other local services behind a password." });
        }
      }
    }
    try {
      const df = await d.run("df", ["-Pk", d.dataDir]);
      const free = Number(df.stdout.trim().split("\n").pop()?.split(/\s+/)[3]);
      if (Number.isFinite(free)) {
        const gb = free / 1024 / 1024;
        add({ name: "Disk", level: gb < 2 ? "fail" : gb < 10 ? "warn" : "ok", detail: `${gb.toFixed(1)} GB free for ${d.dataDir}`, ...gb < 10 ? { fix: "Free some disk space; agents and their browsers write under the data folder." } : {} });
      }
    } catch {
    }
    try {
      const size = statSync6(logFile(d)).size;
      if (size > 200 * 1024 * 1024) add({ name: "Server log", level: "warn", detail: `${Math.round(size / 1024 / 1024)} MB`, fix: `It is safe to empty ${logFile(d)} while Orcie is stopped.` });
    } catch {
    }
  }
  const mark = { ok: "ok  ", warn: "warn", fail: "FAIL" };
  for (const c of out) {
    d.log(`${mark[c.level]}  ${c.name}: ${c.detail}`);
    if (c.fix) d.log(`      \u2192 ${c.fix}`);
  }
  const fails = out.filter((c) => c.level === "fail").length, warns = out.filter((c) => c.level === "warn").length;
  d.log(fails ? `${fails} problem${fails === 1 ? "" : "s"} to fix${warns ? `, ${warns} warning${warns === 1 ? "" : "s"}` : ""}.` : warns ? `No problems; ${warns} warning${warns === 1 ? "" : "s"}.` : "Everything looks fine.");
  return fails ? 1 : 0;
}
async function browserFix(d) {
  const vm = await currentVm(engineIo(d, false));
  if (vm.kind === "own") return "Agents still answer, with their browser off. Run `orcie up`: it loads the profile in Orcie's VM.";
  if (vm.kind === "shared") return readConsent(d.dataDir)[vm.profile] === true ? "Agents still answer, with their browser off. Run `orcie up`: it loads the profile in your Colima VM." : "Agents still answer, with their browser off. Run `orcie browser-profile on` to let Orcie load it into your Colima VM (it asks first).";
  if ((d.os ?? process.platform) === "linux") return "Agents still answer, with their browser off. Load the profile with `sudo apparmor_parser -r /etc/apparmor.d/orcie-browser` (`sudo orcie setup --server` puts the file there; run it again if the file is missing).";
  return "Agents still answer, with their browser off. The browser needs Colima; Docker Desktop and OrbStack can't run it safely.";
}

// packages/server/src/cli/doctor-report.ts
import { closeSync as closeSync2, openSync as openSync2, readFileSync as readFileSync12, readSync, statSync as statSync7 } from "node:fs";
import { join as join18 } from "node:path";

// packages/server/src/cli/autostart.ts
import { chmodSync as chmodSync7, existsSync as existsSync14, mkdirSync as mkdirSync11, readFileSync as readFileSync11, realpathSync as realpathSync4, rmSync as rmSync7, writeFileSync as writeFileSync10 } from "node:fs";
import { join as join17 } from "node:path";

// packages/server/src/cli/self-spawn.ts
import { createRequire as createRequire4 } from "node:module";
import { basename as basename2, dirname as dirname5 } from "node:path";
function runningAsBinary() {
  try {
    return createRequire4(import.meta.url)("node:sea").isSea();
  } catch {
    return false;
  }
}
function binaryIsTestBuild(getAsset) {
  try {
    const get = getAsset ?? (runningAsBinary() ? createRequire4(import.meta.url)("node:sea").getAsset : null);
    if (!get) return false;
    get("test-build");
    return true;
  } catch {
    return false;
  }
}
function entryName(script) {
  const name2 = basename2(script.replace(/\\/g, "/"), ".js");
  return basename2(dirname5(script.replace(/\\/g, "/"))) === "cli" ? `cli/${name2}` : name2;
}
function selfArgs(script, args = [], binary = runningAsBinary()) {
  return binary ? ["__entry", entryName(script), ...args] : ["--no-warnings", script, ...args];
}

// packages/server/src/cli/autostart.ts
var labelFor = (d) => `com.automapal.orcie.${readSettings(d)?.dockerNamespace ?? namespaceFor(d.dataDir)}`;
var plistFor = (a, label) => join17(a.home, "Library/LaunchAgents", `${label}.plist`);
var watchLog = (d) => join17(d.dataDir, "watch.log");
var xml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function plist(d, a, label) {
  const env = { ORCIE_DATA_DIR: d.dataDir, ORCIE_WORKSPACE: d.workspaceId, PATH: a.path, HOME: a.home };
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${xml(label)}</string>
  <key>ProgramArguments</key>
  <array><string>${xml(a.launcher)}</string><string>watch</string></array>
  <key>EnvironmentVariables</key>
  <dict>
${Object.entries(env).map(([k, v]) => `    <key>${k}</key><string>${xml(v)}</string>`).join("\n")}
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>ProcessType</key><string>Background</string>
  <key>StandardOutPath</key><string>${xml(watchLog(d))}</string>
  <key>StandardErrorPath</key><string>${xml(watchLog(d))}</string>
</dict>
</plist>
`;
}
var unitNameFor = (d) => `orcie-${readSettings(d)?.dockerNamespace ?? namespaceFor(d.dataDir)}.service`;
var unitFileFor = (a, name2) => join17(a.home, ".config/systemd/user", name2);
var unsafeForUnit2 = (v) => /["\\$%`\s]/.test(v);
function unit(d, a) {
  const env = { ORCIE_DATA_DIR: d.dataDir, ORCIE_WORKSPACE: d.workspaceId, PATH: a.path, HOME: a.home };
  return `[Unit]
Description=Orcie (${d.dataDir})
After=network-online.target

[Service]
ExecStart="${a.launcher}" watch
${Object.entries(env).map(([k, v]) => `Environment="${k}=${v}"`).join("\n")}
Restart=always
RestartSec=30
TimeoutStopSec=45
UMask=0077
StandardOutput=append:${watchLog(d)}
StandardError=append:${watchLog(d)}

[Install]
WantedBy=default.target
`;
}
async function autostartLinux(d, a, sub) {
  const name2 = unitNameFor(d), file = unitFileFor(a, name2);
  const sc = (...args) => d.run("systemctl", ["--user", ...args]);
  switch (sub) {
    case "on": {
      const bad = [d.dataDir, d.workspaceId, a.path, a.home, a.launcher, watchLog(d)].find(unsafeForUnit2);
      if (bad !== void 0) {
        d.log(`Not turning autostart on: a path has a character a systemd unit can't hold safely (${JSON.stringify(bad)}). Nothing changed.`);
        return 1;
      }
      chmodSync7(d.dataDir, 448);
      if (existsSync14(join17(d.dataDir, "service-token"))) chmodSync7(join17(d.dataDir, "service-token"), 384);
      mkdirSync11(join17(a.home, ".config/systemd/user"), { recursive: true });
      writeFileSync10(file, unit(d, a), { mode: 420 });
      await sc("daemon-reload");
      const r = await sc("enable", "--now", name2);
      if (r.code !== 0) {
        rmSync7(file, { force: true });
        await sc("daemon-reload");
        d.log(`systemd refused the user service (${r.stderr.trim() || `systemctl exit ${r.code}`}). Nothing else changed.`);
        return 1;
      }
      d.log(`Autostart is on: the watchdog runs as your user (${name2}) and restarts Orcie if it stops answering. Its log: ${watchLog(d)}`);
      const user = a.user ?? "";
      const linger = user ? (await d.run("loginctl", ["show-user", user, "--property=Linger"])).stdout.trim() : "";
      if (user && linger !== "Linger=yes") {
        d.log(`So it also starts after a reboot with nobody logged in, ${user} needs "linger": loginctl enable-linger ${user}`);
        let ok = (await d.run("loginctl", ["enable-linger", user])).code === 0;
        if (!ok) {
          d.log(`That needs an administrator. Running: sudo${a.tty ? "" : " -n"} loginctl enable-linger ${user}`);
          ok = (await d.run("sudo", [...a.tty ? [] : ["-n"], "loginctl", "enable-linger", user])).code === 0;
        }
        d.log(ok ? "Linger is on: Orcie starts at boot." : `Linger is still off: Orcie starts when ${user} logs in. Run sudo loginctl enable-linger ${user} to start it at boot.`);
      }
      d.log("Turn it off with `orcie autostart off` (Orcie keeps running).");
      return 0;
    }
    case "off": {
      const had = existsSync14(file);
      if (had) await sc("disable", "--now", name2);
      rmSync7(file, { force: true });
      if (had) await sc("daemon-reload");
      d.log(had ? "Autostart is off. Orcie keeps running until `orcie down`. (Linger, if on, is left as it was.)" : "Autostart was not on.");
      return 0;
    }
    case "status": {
      const on = existsSync14(file), live = on && (await sc("is-active", "--quiet", name2)).code === 0;
      d.log(on ? `Autostart: on${live ? ", watchdog running" : ", watchdog not running (run `orcie autostart on`)"}.` : "Autostart: off. Run `orcie autostart on` to start Orcie at boot and keep it running.");
      return 0;
    }
    default:
      d.log("Usage: orcie autostart on | off | status");
      return 1;
  }
}
var taskNameFor = (d) => `Orcie-${readSettings(d)?.dockerNamespace ?? namespaceFor(d.dataDir)}`;
function taskXml(d, w) {
  const script = join17(w.root, "packages", "server", "dist", "cli", "login-start.js");
  const args = [script, d.dataDir, d.workspaceId].map((v) => `"${v}"`).join(" ");
  return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>${xml(`Orcie (${d.dataDir})`)}</Description></RegistrationInfo>
  <Triggers><LogonTrigger><Enabled>true</Enabled><UserId>${xml(w.sid)}</UserId></LogonTrigger></Triggers>
  <Principals><Principal id="Author"><UserId>${xml(w.sid)}</UserId><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <ExecutionTimeLimit>PT5M</ExecutionTimeLimit>
    <Enabled>true</Enabled>
  </Settings>
  <Actions Context="Author"><Exec><Command>${xml(w.node)}</Command><Arguments>${xml(args)}</Arguments><WorkingDirectory>${xml(w.root)}</WorkingDirectory></Exec></Actions>
</Task>
`;
}
async function autostartWindows(d, a, sub) {
  const w = a.win;
  if (!w) {
    d.log("Autostart on Windows needs this user's account id; nothing changed.");
    return 1;
  }
  const name2 = taskNameFor(d);
  const exists = async () => (await d.run("schtasks", ["/Query", "/TN", name2])).code === 0;
  switch (sub) {
    case "on": {
      const bad = [d.dataDir, d.workspaceId, w.node, w.root].find((v) => /["\r\n\0]/.test(v));
      if (bad !== void 0) {
        d.log(`Not turning autostart on: a path has a character a Windows task can't hold (${JSON.stringify(bad)}). Nothing changed.`);
        return 1;
      }
      const file = join17(w.tmp, `${name2}.xml`);
      writeFileSync10(file, Buffer.concat([Buffer.from([255, 254]), Buffer.from(taskXml(d, w), "utf16le")]), { mode: 384 });
      try {
        const r = await d.run("schtasks", ["/Create", "/TN", name2, "/XML", file, "/F"]);
        if (r.code !== 0) {
          d.log(`Windows refused the logon task (${r.stderr.trim() || `schtasks exit ${r.code}`}). Nothing else changed.`);
          return 1;
        }
      } finally {
        rmSync7(file, { force: true });
      }
      d.log(`Autostart is on: Orcie starts when you log in, and the watchdog restarts it if it stops answering. Its log: ${watchLog(d)}`);
      d.log("Turn it off with `orcie autostart off` (Orcie keeps running).");
      return 0;
    }
    case "off": {
      if (!await exists()) {
        d.log("Autostart was not on.");
        return 0;
      }
      const r = await d.run("schtasks", ["/Delete", "/TN", name2, "/F"]);
      if (r.code !== 0) {
        d.log(`Windows didn't remove the logon task (${r.stderr.trim() || `schtasks exit ${r.code}`}).`);
        return 1;
      }
      d.log("Autostart is off. Orcie keeps running until `orcie down`.");
      return 0;
    }
    case "status":
      d.log(await exists() ? "Autostart: on (Orcie starts when you log in)." : "Autostart: off. Run `orcie autostart on` to start Orcie when you log in.");
      return 0;
    default:
      d.log("Usage: orcie autostart on | off | status");
      return 1;
  }
}
async function autostart(d, a, args) {
  const sub = args[0] ?? "status";
  if (a.platform === "win32") {
    if (!readSettings(d)) {
      d.log("Not set up yet. Run `orcie setup` first.");
      return 1;
    }
    return autostartWindows(d, a, sub);
  }
  if (a.platform === "linux") {
    if (!readSettings(d)) {
      d.log("Not set up yet. Run `orcie setup` first.");
      return 1;
    }
    return autostartLinux(d, a, sub);
  }
  if (a.platform !== "darwin") {
    d.log("Autostart works on macOS, Linux and Windows.");
    return 1;
  }
  if (a.uid === void 0) {
    d.log("Autostart on a Mac needs the user id, and this system gives none. Nothing changed.");
    return 1;
  }
  if (!readSettings(d)) {
    d.log("Not set up yet. Run `orcie setup` first.");
    return 1;
  }
  const label = labelFor(d), file = plistFor(a, label), domain = `gui/${a.uid}`;
  const loaded = async () => (await d.run("launchctl", ["print", `${domain}/${label}`])).code === 0;
  switch (sub) {
    case "on": {
      if (await loaded()) await d.run("launchctl", ["bootout", `${domain}/${label}`]);
      mkdirSync11(join17(a.home, "Library/LaunchAgents"), { recursive: true });
      writeFileSync10(file, plist(d, a, label), { mode: 420 });
      const r = await d.run("launchctl", ["bootstrap", domain, file]);
      if (r.code !== 0) {
        d.log(`macOS refused the login item (${r.stderr.trim() || `launchctl exit ${r.code}`}). Nothing else changed.`);
        return 1;
      }
      d.log(`Autostart is on: Orcie starts when you log in, and the watchdog restarts it if it stops answering. Its log: ${watchLog(d)}`);
      d.log("Turn it off with `orcie autostart off` (Orcie keeps running).");
      return 0;
    }
    case "off": {
      const was = await loaded();
      if (was) await d.run("launchctl", ["bootout", `${domain}/${label}`]);
      const had = existsSync14(file);
      rmSync7(file, { force: true });
      d.log(was || had ? "Autostart is off. Orcie keeps running until `orcie down`." : "Autostart was not on.");
      return 0;
    }
    case "status": {
      const on = existsSync14(file), live = await loaded();
      d.log(on ? `Autostart: on${live ? ", watchdog running" : ", watchdog not running (it starts at the next login, or run `orcie autostart on`)"}.` : "Autostart: off. Run `orcie autostart on` to start Orcie when you log in.");
      return 0;
    }
    default:
      d.log("Usage: orcie autostart on | off | status");
      return 1;
  }
}
var WATCH_SLOW_MAX_MS = 10 * 6e4;
var WATCH_HEALTH_TIMEOUT_MS = 1e4;
async function watch(d, o = {}) {
  const s = readSettings(d);
  if (!s) {
    d.log("Not set up yet. Run `orcie setup` first.");
    return 1;
  }
  const interval = o.intervalMs ?? 2e4, slowMax = o.slowMaxMs ?? WATCH_SLOW_MAX_MS;
  const slowLimit = Math.max(1, Math.ceil(slowMax / interval));
  const stamp = (l) => d.log(`${(/* @__PURE__ */ new Date()).toISOString()} ${l}`);
  const healthy = async () => (await d.get(`http://127.0.0.1:${s.port}/api/health`, {}, { timeoutMs: WATCH_HEALTH_TIMEOUT_MS }))?.status === 200;
  const gone = async () => {
    const pid = readPid(d);
    return pid === void 0 || !d.alive(pid) || await d.portFree(s.port);
  };
  stamp(`watchdog started for ${d.dataDir} (port ${s.port})`);
  const ownerStopped = () => existsSync14(stoppedMark(d));
  if (ownerStopped()) {
    if (!await healthy()) stamp("Orcie was stopped with `orcie down`: not starting it (`orcie up` starts it, and the watchdog keeps it up again)");
  } else {
    stamp("making sure Orcie is running on this build");
    await up(d).catch(() => 1);
  }
  let slow = 0, checks = 0;
  while (!(o.stopped?.() ?? false) && (o.maxChecks === void 0 || checks < o.maxChecks)) {
    await d.sleep(interval);
    if (o.stopped?.()) break;
    if (o.ownFile && !existsSync14(o.ownFile)) {
      stamp("this Orcie was upgraded or removed: the watchdog exits (launchd starts the new one)");
      return 0;
    }
    checks++;
    if (await healthy()) {
      if (slow > 0) stamp("Orcie answers again");
      slow = 0;
      continue;
    }
    if (ownerStopped()) {
      slow = 0;
      continue;
    }
    if (imagesBuilding(d)) {
      slow = 0;
      continue;
    }
    if (await gone()) stamp("Orcie is not running: starting it again");
    else {
      slow++;
      if (slow === 1) stamp(`Orcie is running but did not answer within ${WATCH_HEALTH_TIMEOUT_MS / 1e3} s (slow, not restarted; it is restarted only after ${Math.round(slowMax / 6e4)} minutes of this)`);
      if (slow < slowLimit) continue;
      stamp(`Orcie has not answered for ${Math.round(slowMax / 6e4)} minutes: restarting it`);
    }
    await down(d).catch(() => 1);
    rmSync7(stoppedMark(d), { force: true });
    const r = await up(d).catch(() => 1);
    stamp(r === 0 ? "restarted" : "the restart failed; trying again on the next checks");
    slow = 0;
  }
  stamp("watchdog stopped");
  return 0;
}
function launcherFrom(env, root2, os = process.platform, binary = runningAsBinary() ? process.execPath : void 0) {
  const l = env["ORCIE_LAUNCHER"];
  if (binary) {
    const real2 = (p) => {
      try {
        return realpathSync4(p);
      } catch {
        return p;
      }
    };
    let text = "";
    try {
      if (l && l !== binary) text = readFileSync11(l, "utf8");
    } catch {
    }
    const runs = text.startsWith("#!") && text.split("\n").some((line) => {
      const m = /^exec "(.+)" "\$@"$/.exec(line);
      return m !== null && (m[1] === binary || real2(m[1]) === real2(binary));
    });
    return runs ? l : binary;
  }
  if (l && existsSync14(l)) {
    try {
      if (readFileSync11(l, "utf8").startsWith("#!")) return l;
    } catch {
    }
  }
  return os === "win32" ? join17(root2, "bin", "orcie.cjs") : join17(root2, "orcie");
}

// packages/server/src/cli/doctor-report.ts
var REPORT_START = "----- Orcie report (redacted): copy from this line down to the end line -----";
var REPORT_END = "----- end of Orcie report -----";
var REPORT_HIDDEN = "\u2026(hidden)";
var JOURNAL_LINES = 50;
var LOG_TAIL_BYTES = 1024 * 1024;
var TURN_FAILED = "agent turn failed:";
var SHAPES = [
  [/\b(authorization|cookie|set-cookie)(["']?\s*[:=]\s*)[^\n]+/gi, `$1$2${REPORT_HIDDEN}`],
  [/\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, `$1 ${REPORT_HIDDEN}`],
  [/\b(sk-(?!ant-)[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AIza[0-9A-Za-z_-]{30,}|ya29\.[0-9A-Za-z._-]{20,}|xox[abpr]-[0-9A-Za-z-]{10,})/g, REPORT_HIDDEN],
  [/\b([A-Za-z0-9_-]*(?:token|secret|password|passwd|api[_-]?key|apikey)["']?\s*[:=]\s*["']?)(?![0-9]+\b)[^\s"',;&]{6,}/gi, `$1${REPORT_HIDDEN}`],
  [/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, REPORT_HIDDEN]
  // a JWT
];
function redactReport(text, secrets) {
  let t = redactTokens(text);
  for (const s of [...new Set(secrets.map((x) => x.trim()))].filter((x) => x.length >= 8).sort((a, b) => b.length - a.length)) t = t.split(s).join(REPORT_HIDDEN);
  for (const [re, by] of SHAPES) t = t.replace(re, by);
  return t;
}
function knownSecrets(d) {
  const out = [];
  try {
    out.push(readFileSync12(join18(d.dataDir, "service-token"), "utf8"));
  } catch {
  }
  for (const kind2 of ["provider", "connector", "agent", "signin"]) {
    try {
      for (const name2 of d.credentials.list(kind2)) {
        const v = d.credentials.get(kind2, name2);
        if (v) out.push(v);
      }
    } catch {
    }
  }
  return out.flatMap((v) => v.includes("\n") ? [v, ...v.split(/\r?\n/)] : [v]);
}
var JOURNAL_MARKER = /^-- .* --$/;
function readTail(f) {
  try {
    const size = statSync7(f).size, n2 = Math.min(size, LOG_TAIL_BYTES), buf = Buffer.alloc(n2);
    const fd = openSync2(f, "r");
    try {
      readSync(fd, buf, 0, n2, size - n2);
    } finally {
      closeSync2(fd);
    }
    const text = buf.toString("utf8");
    return n2 < size ? text.slice(text.indexOf("\n") + 1) : text;
  } catch {
    return void 0;
  }
}
function lastTurnError(d) {
  const text = readTail(logFile(d));
  if (text === void 0) return `none (no server log in ${d.dataDir})`;
  const line = text.split("\n").reverse().find((l) => l.includes(TURN_FAILED));
  return line ? line.trim() : "none in the server log";
}
function fileTail(f, missing) {
  const text = readTail(f);
  if (text === void 0) return [missing];
  const lines = text.split("\n").filter((l) => l.trim() !== "");
  return lines.length === 0 ? ["none (the log is empty)"] : lines.slice(-JOURNAL_LINES);
}
function macLogs(d) {
  return [
    `== Server log (last ${JOURNAL_LINES} lines) ==`,
    ...fileTail(logFile(d), `none (no server log in ${d.dataDir})`),
    "",
    `== Watchdog log, launchd (last ${JOURNAL_LINES} lines) ==`,
    ...fileTail(watchLog(d), "none (no watch.log: autostart is off, see `orcie autostart status`)")
  ];
}
async function journalTail(d) {
  const os = d.os ?? process.platform;
  if (os !== "linux") return ["none (orcie.service runs only on a Linux server install)"];
  if (d.serverMode !== true) return ["none (this Orcie isn't the system service; see `orcie logs`)"];
  const r = await d.run("journalctl", ["-u", "orcie.service", "-n", String(JOURNAL_LINES), "--no-pager", "-o", "short-iso"], { timeoutMs: 15e3 }).catch(() => ({ code: 127, stdout: "", stderr: "journalctl not found" }));
  const lines = r.stdout.split("\n").filter((l) => l.trim() !== "");
  if (r.code !== 0 || !lines.some((l) => !JOURNAL_MARKER.test(l.trim()))) {
    const why = r.stderr.trim().split("\n")[0] || (r.code === 0 ? "no entries" : `journalctl exited ${r.code}`);
    return [`unavailable (${why}). Run \`sudo orcie doctor --report\`, or \`sudo journalctl -u orcie.service -n ${JOURNAL_LINES} --no-pager\`.`];
  }
  return lines.slice(-JOURNAL_LINES);
}
async function doctorReport(d) {
  const rows = [];
  const rc = await doctor({ ...d, log: (l) => rows.push(l) });
  const os = d.os ?? process.platform;
  const lines = [
    REPORT_START,
    `Orcie ${d.buildId ?? "dev build"} on ${os}${d.serverMode === true ? " (system service)" : ""}, Node ${d.nodeVersion}`,
    "",
    "== orcie doctor ==",
    ...rows,
    "",
    "== Last failed agent turn ==",
    lastTurnError(d),
    "",
    ...os === "darwin" ? macLogs(d) : [`== orcie.service journal (last ${JOURNAL_LINES} lines) ==`, ...await journalTail(d)],
    REPORT_END
  ];
  const secrets = knownSecrets(d);
  for (const l of lines) d.log(redactReport(l, secrets));
  return rc;
}

// packages/server/src/cli/safe-cwd.ts
function leaveStartFolder(serverMode, home, chdir = process.chdir) {
  for (const dir of serverMode || !home ? ["/"] : [home, "/"]) {
    try {
      chdir(dir);
      return dir;
    } catch {
    }
  }
  return void 0;
}

// packages/server/src/cli/orcie.ts
import { chmodSync as chmodSync8, rmSync as rmSyncFs, realpathSync as realpathSync5, statSync as statSync9, writeFileSync as writeFileSync13 } from "node:fs";

// packages/plugin-sdk/src/semver.ts
var NUM = "(0|[1-9][0-9]{0,8})";
var IDENT = "(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)";
var SEMVER = new RegExp(`^${NUM}\\.${NUM}\\.${NUM}(?:-${IDENT}(?:\\.${IDENT})*)?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$`);
var isSemver = (v) => typeof v === "string" && v.length <= 64 && SEMVER.test(v);
var cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
var n = (s) => s === void 0 ? void 0 : Number(s);
var X = "(?:x|\\*)";
var CARET = new RegExp(`^\\^${NUM}(?:\\.${NUM}(?:\\.${NUM})?)?$`);
var TILDE = new RegExp(`^~${NUM}\\.${NUM}(?:\\.${NUM})?$`);
var PLAIN = new RegExp(`^${NUM}(?:\\.(?:${NUM}|${X})(?:\\.(?:${NUM}|${X}))?)?$`);
function parseApiRange(s) {
  if (s.length > 32) return void 0;
  let m = CARET.exec(s);
  if (m) {
    const a = n(m[1]), b = n(m[2]), c = n(m[3]);
    const min = [a, b ?? 0, c ?? 0];
    if (a > 0 || b === void 0) return { min, max: [a + 1, 0, 0] };
    if (b > 0 || c === void 0) return { min, max: [0, b + 1, 0] };
    return { min, max: [0, 0, c + 1] };
  }
  m = TILDE.exec(s);
  if (m) {
    const a = n(m[1]), b = n(m[2]);
    return { min: [a, b, n(m[3]) ?? 0], max: [a, b + 1, 0] };
  }
  m = PLAIN.exec(s);
  if (m) {
    const parts = s.split(".");
    const a = Number(parts[0]);
    const b = parts[1] === void 0 || /^[x*]$/.test(parts[1]) ? void 0 : Number(parts[1]);
    const cs = parts[2];
    if (b === void 0) return cs !== void 0 && !/^[x*]$/.test(cs) ? void 0 : { min: [a, 0, 0], max: [a + 1, 0, 0] };
    if (cs === void 0 || /^[x*]$/.test(cs)) return { min: [a, b, 0], max: [a, b + 1, 0] };
    const c = Number(cs);
    return { min: [a, b, c], max: [a, b, c + 1] };
  }
  return void 0;
}
function apiSatisfies(r, version2) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version2);
  if (!m) return false;
  const v = [Number(m[1]), Number(m[2]), Number(m[3])];
  return cmp(v, r.min) >= 0 && cmp(v, r.max) < 0;
}

// packages/plugin-sdk/src/paths.ts
var BAD_CHARS = /[\u0000-\u001f\u007f\\:*?"<>|]/;
function safePath(p) {
  let s = p;
  while (s.startsWith("./")) s = s.slice(2);
  if (s.length === 0 || s.length > PLUGIN_LIMITS.pathChars || s.startsWith("/") || BAD_CHARS.test(s)) return void 0;
  if (s.split("/").some((seg) => seg === "" || seg === "." || seg === "..")) return void 0;
  return s;
}

// packages/plugin-sdk/src/manifest.ts
var isObj5 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var UNSAFE_TEXT = PLUGIN_UNSAFE_TEXT;
var LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
function isNetHost(h) {
  if (typeof h !== "string" || h.length > 253) return false;
  const labels = h.split(".");
  return labels.length >= 2 && labels.every((l) => LABEL.test(l)) && !/^[0-9]+$/.test(labels[labels.length - 1]);
}
var PRINTABLE = /^[\x20-\x7e]+$/;
function isJwtIssuer(v) {
  if (typeof v !== "string" || v.length > PLUGIN_CHAT_CHANNEL_LIMITS.issuerChars || !PRINTABLE.test(v)) return false;
  return !/^[A-Za-z][A-Za-z0-9+.-]*:/.test(v) || /^https:\/\/[^/?#\s]+/.test(v);
}
function isJwksUrl(v) {
  if (typeof v !== "string" || v.length > 2048 || !PRINTABLE.test(v) || v.includes("{{")) return false;
  let u;
  try {
    u = new URL(v);
  } catch {
    return false;
  }
  return u.protocol === "https:" && u.port === "" && u.username === "" && u.password === "" && u.hostname !== "";
}
function isTokenUrl(v) {
  if (typeof v !== "string" || v.length > 2048 || /\{\{secret:|%7B%7Bsecret:/i.test(v) || PLUGIN_UNSAFE_TEXT.test(v) || /\s/.test(v)) return false;
  let u;
  try {
    u = new URL(v);
  } catch {
    return false;
  }
  return u.protocol === "https:" && u.port === "" && u.username === "" && u.password === "" && u.hash === "" && isNetHost(u.hostname) && /^https:\/\/[^/?#@]+/i.exec(v)?.[0].slice(8) === u.hostname;
}
var TOP = ["id", "name", "version", "author", "orcieApi", "entry", "runtime", "ports", "net", "secrets", "people", "tools", "oauth", "settings"];
function validateManifest(raw, o = {}) {
  const problems = [];
  const bad = (path, code, message) => {
    problems.push({ path, code, message });
  };
  if (!isObj5(raw)) return { ok: false, problems: [{ path: "", code: "not_object", message: "the manifest must be a JSON object" }] };
  for (const k of Object.keys(raw)) if (!TOP.includes(k)) bad(k, "unknown_field", `unknown field "${k}"`);
  const text = (path, v, max) => {
    if (typeof v !== "string" || v.trim().length === 0) {
      bad(path, "required", `${path} must be a non-empty string`);
      return false;
    }
    if (v.length > max) {
      bad(path, "too_long", `${path} is longer than ${max} characters`);
      return false;
    }
    if (UNSAFE_TEXT.test(v)) {
      bad(path, "unsafe_text", `${path} holds control or direction characters`);
      return false;
    }
    return true;
  };
  const list = (path, v, max, required) => {
    if (v === void 0 && !required) return [];
    if (!Array.isArray(v)) {
      bad(path, "not_list", `${path} must be a list`);
      return [];
    }
    if (v.length > max) {
      bad(path, "too_many", `${path} has more than ${max} entries`);
      return [];
    }
    return v;
  };
  const fields = (path, v, allowed) => {
    for (const k of Object.keys(v)) if (!allowed.includes(k)) bad(`${path}.${k}`, "unknown_field", `unknown field "${path}.${k}"`);
  };
  const keySlot = (path, v) => {
    if (v["key"] !== "rs256") bad(`${path}.key`, "key_invalid", `${path}.key must be "rs256"`);
    if ("hosts" in v) bad(`${path}.hosts`, "hosts_with_key", `${path} is a key slot, so it can't list hosts`);
    if (!isObj5(raw["oauth"])) bad(`${path}.key`, "key_needs_oauth", `${path} is a key slot, which needs the top-level oauth`);
  };
  const id = raw["id"];
  const idOk = typeof id === "string" && id.length >= PLUGIN_ID_MIN && id.length <= PLUGIN_ID_MAX && PLUGIN_ID.test(id);
  if (!idOk) bad("id", "id_invalid", `id must be ${PLUGIN_ID_MIN} to ${PLUGIN_ID_MAX} characters of a-z, 0-9 and single inner "-", starting with a letter`);
  else if (PLUGIN_RESERVED_IDS.includes(id)) bad("id", "id_reserved", `id "${id}" is Orcie's own (${PLUGIN_RESERVED_IDS.join(", ")})`);
  text("name", raw["name"], PLUGIN_LIMITS.nameChars);
  text("author", raw["author"], PLUGIN_LIMITS.authorChars);
  if (!isSemver(raw["version"])) bad("version", "version_invalid", "version must be a strict semver version, like 1.0.0");
  const range = typeof raw["orcieApi"] === "string" ? parseApiRange(raw["orcieApi"]) : void 0;
  if (!range) bad("orcieApi", "api_invalid", 'orcieApi must be a range like "^1", "^1.2", "~1.2.0", "1.x" or "1.2.3"');
  else if (!apiSatisfies(range, o.api ?? PLUGIN_API_VERSION)) bad("orcieApi", "api_unsupported", `orcieApi "${raw["orcieApi"]}" doesn't include this host's plugin API ${o.api ?? PLUGIN_API_VERSION}`);
  const entry = raw["entry"];
  if (typeof entry !== "string" || safePath(entry) !== entry || !/\.(m|c)?js$/.test(entry)) bad("entry", "entry_invalid", "entry must be a relative path to a .js, .mjs or .cjs file in the package, with no . or .. parts");
  if (!PLUGIN_RUNTIMES.includes(raw["runtime"])) bad("runtime", "runtime_invalid", `runtime must be one of: ${PLUGIN_RUNTIMES.join(", ")}`);
  const net = [];
  list("net", raw["net"], PLUGIN_LIMITS.netHosts, true).forEach((h, i) => {
    if (!isNetHost(h)) bad(`net[${i}]`, "host_invalid", `net[${i}] must be an exact lowercase DNS name: no scheme, port, wildcard or IP`);
    else if (net.includes(h)) bad(`net[${i}]`, "duplicate", `net[${i}] "${h}" is listed twice`);
    else net.push(h);
  });
  let portCount = 0;
  let cloudChannels = 0;
  const memberAs = [];
  const ports = raw["ports"];
  if (!isObj5(ports)) bad("ports", "required", "ports must be an object");
  else {
    fields("ports", ports, ["signin", "notify", "hooks", "messages", "channels"]);
    for (const kind2 of ["signin", "notify"]) {
      const seen = /* @__PURE__ */ new Set();
      list(`ports.${kind2}`, ports[kind2], PLUGIN_LIMITS.portsPerKind, false).forEach((e, i) => {
        const p = `ports.${kind2}[${i}]`;
        portCount++;
        if (!isObj5(e)) {
          bad(p, "not_object", `${p} must be an object`);
          return;
        }
        fields(p, e, kind2 === "notify" ? ["id", "label", "link"] : ["id", "label"]);
        const pid = e["id"];
        if (typeof pid !== "string" || pid.length > PLUGIN_ID_MAX || !PLUGIN_PORT_ID.test(pid)) bad(`${p}.id`, "port_id_invalid", `${p}.id must be a-z, 0-9 and single inner "-", starting with a letter`);
        else if (seen.has(pid)) bad(`${p}.id`, "duplicate", `${p}.id "${pid}" is listed twice`);
        else {
          seen.add(pid);
          if (kind2 === "notify" && idOk) {
            const full = pluginChannelId(id, pid);
            if (!PLUGIN_CHANNEL_ID.test(full)) bad(`${p}.id`, "channel_id_too_long", `the channel id "${full}" must be 32 characters at most`);
          }
        }
        text(`${p}.label`, e["label"], PLUGIN_LIMITS.labelChars);
        if (kind2 === "notify" && e["link"] !== void 0 && typeof e["link"] !== "boolean") bad(`${p}.link`, "not_boolean", `${p}.link must be true or false`);
      });
    }
    const paths = /* @__PURE__ */ new Set();
    list("ports.hooks", ports["hooks"], PLUGIN_LIMITS.portsPerKind, false).forEach((e, i) => {
      const p = `ports.hooks[${i}]`;
      portCount++;
      if (!isObj5(e)) {
        bad(p, "not_object", `${p} must be an object`);
        return;
      }
      fields(p, e, ["path", "maxBody"]);
      const hp = e["path"];
      if (typeof hp !== "string" || !PLUGIN_HOOK_PATH.test(hp)) bad(`${p}.path`, "hook_path_invalid", `${p}.path must be one path segment of A-Z, a-z, 0-9, _ and -`);
      else if (paths.has(hp)) bad(`${p}.path`, "duplicate", `${p}.path "${hp}" is listed twice`);
      else paths.add(hp);
      const mb = e["maxBody"];
      if (mb !== void 0 && !(Number.isSafeInteger(mb) && mb >= 1 && mb <= PLUGIN_LIMITS.hookBodyMax)) bad(`${p}.maxBody`, "max_body_invalid", `${p}.maxBody must be a whole number of bytes from 1 to ${PLUGIN_LIMITS.hookBodyMax}`);
    });
    const msgIds = /* @__PURE__ */ new Set();
    list("ports.messages", ports["messages"], PLUGIN_AGENT_LIMITS.messagesEntries, false).forEach((e, i) => {
      const p = `ports.messages[${i}]`;
      portCount++;
      if (!isObj5(e)) {
        bad(p, "not_object", `${p} must be an object`);
        return;
      }
      fields(p, e, ["id", "label", "as"]);
      const pid = e["id"];
      if (typeof pid !== "string" || pid.length > PLUGIN_ID_MAX || !PLUGIN_PORT_ID.test(pid)) bad(`${p}.id`, "port_id_invalid", `${p}.id must be a-z, 0-9 and single inner "-", starting with a letter`);
      else if (msgIds.has(pid)) bad(`${p}.id`, "duplicate", `${p}.id "${pid}" is listed twice`);
      else msgIds.add(pid);
      text(`${p}.label`, e["label"], PLUGIN_AGENT_LIMITS.messageLabelChars);
      const as = e["as"];
      if (!Array.isArray(as) || as.length === 0 || new Set(as).size !== as.length || !as.every((a) => PLUGIN_MESSAGE_AS.includes(a))) {
        bad(`${p}.as`, "as_invalid", `${p}.as must list one or both of: ${PLUGIN_MESSAGE_AS.join(", ")}`);
      } else if (as.includes("member")) memberAs.push(`${p}.as`);
    });
    const chIds = /* @__PURE__ */ new Set();
    const chHooks = /* @__PURE__ */ new Set();
    list("ports.channels", ports["channels"], PLUGIN_CHAT_CHANNEL_LIMITS.channelsEntries, false).forEach((e, i) => {
      const p = `ports.channels[${i}]`;
      portCount++;
      if (!isObj5(e)) {
        bad(p, "not_object", `${p} must be an object`);
        return;
      }
      fields(p, e, ["id", "label", "hook", "jwt", "secrets", "files", "cloud"]);
      const pid = e["id"];
      if (typeof pid !== "string" || pid.length > PLUGIN_ID_MAX || !PLUGIN_PORT_ID.test(pid)) bad(`${p}.id`, "port_id_invalid", `${p}.id must be a-z, 0-9 and single inner "-", starting with a letter`);
      else if (chIds.has(pid)) bad(`${p}.id`, "duplicate", `${p}.id "${pid}" is listed twice`);
      else chIds.add(pid);
      text(`${p}.label`, e["label"], PLUGIN_CHAT_CHANNEL_LIMITS.channelLabelChars);
      if ("hook" in e) {
        const hk = e["hook"];
        if (typeof hk !== "string" || !paths.has(hk)) bad(`${p}.hook`, "hook_unknown", `${p}.hook must be one of the ports.hooks paths`);
        else if (chHooks.has(hk)) bad(`${p}.hook`, "duplicate", `${p}.hook "${hk}" is used by another channel`);
        else chHooks.add(hk);
      }
      if ("files" in e) {
        const fp = `${p}.files`;
        const f = e["files"];
        if (!isObj5(f)) bad(fp, "not_object", `${fp} must be an object`);
        else {
          fields(fp, f, ["in", "out", "maxBytes"]);
          for (const k of ["in", "out"]) {
            if (!(k in f)) bad(`${fp}.${k}`, "required", `${fp}.${k} must be true or false`);
            else if (typeof f[k] !== "boolean") bad(`${fp}.${k}`, "not_boolean", `${fp}.${k} must be true or false`);
          }
          const mb = f["maxBytes"];
          const { maxBytesMin, maxBytes } = PLUGIN_CHANNEL_FILE_LIMITS;
          if (!("maxBytes" in f)) bad(`${fp}.maxBytes`, "required", `${fp}.maxBytes must be a whole number of bytes from ${maxBytesMin} to ${maxBytes}`);
          else if (!(Number.isSafeInteger(mb) && mb >= maxBytesMin && mb <= maxBytes)) bad(`${fp}.maxBytes`, "max_bytes_invalid", `${fp}.maxBytes must be a whole number of bytes from ${maxBytesMin} to ${maxBytes}`);
        }
      }
      if ("jwt" in e) {
        const jw = e["jwt"];
        if (!("hook" in e)) bad(`${p}.jwt`, "jwt_without_hook", `${p}.jwt needs a hook on the same channel`);
        if (!isObj5(jw)) bad(`${p}.jwt`, "not_object", `${p}.jwt must be an object`);
        else {
          fields(`${p}.jwt`, jw, ["issuer", "jwksUrl"]);
          if (!isJwtIssuer(jw["issuer"])) bad(`${p}.jwt.issuer`, "issuer_invalid", `${p}.jwt.issuer must be 1 to ${PLUGIN_CHAT_CHANNEL_LIMITS.issuerChars} printable ASCII characters, and an https: URL when it is a URL`);
          if (!isJwksUrl(jw["jwksUrl"])) bad(`${p}.jwt.jwksUrl`, "jwks_url_invalid", `${p}.jwt.jwksUrl must be an https: URL on port 443, with no user name, password or {{secret:\u2026}}`);
        }
      }
      if ("cloud" in e) {
        const cl = e["cloud"];
        if (typeof cl !== "string" || !PLUGIN_CLOUD_PROVIDER.test(cl)) bad(`${p}.cloud`, "cloud_invalid", `${p}.cloud must be a provider name of 1 to 32 characters: a-z, 0-9 and -, starting with a letter`);
        else cloudChannels++;
        if (!("hook" in e)) bad(`${p}.cloud`, "cloud_without_hook", `${p}.cloud needs a hook on the same channel`);
      }
      const slotNames = /* @__PURE__ */ new Set();
      list(`${p}.secrets`, e["secrets"], PLUGIN_CHAT_CHANNEL_LIMITS.channelSecrets, false).forEach((s, j) => {
        const sp = `${p}.secrets[${j}]`;
        if (!isObj5(s)) {
          bad(sp, "not_object", `${sp} must be an object`);
          return;
        }
        fields(sp, s, ["name", "label", "hosts", "url", "audience", "key"]);
        if ("url" in s) {
          bad(`${sp}.url`, "url_not_allowed", `${sp} is a binding secret, so it names hosts, not an owner-set URL`);
          return;
        }
        const n2 = s["name"];
        if (typeof n2 !== "string" || !PLUGIN_SECRET_NAME.test(n2)) bad(`${sp}.name`, "secret_name_invalid", `${sp}.name must be upper case: A-Z, 0-9 and _, starting with a letter`);
        else if (slotNames.has(n2)) bad(`${sp}.name`, "duplicate", `${sp}.name "${n2}" is listed twice`);
        else slotNames.add(n2);
        text(`${sp}.label`, s["label"], PLUGIN_LIMITS.labelChars);
        if ("audience" in s) {
          if (s["audience"] !== true) bad(`${sp}.audience`, "audience_invalid", `${sp}.audience must be true (or left out)`);
          if ("hosts" in s) bad(`${sp}.hosts`, "hosts_with_audience", `${sp} is an audience slot, so it can't list hosts`);
          return;
        }
        if ("key" in s) {
          keySlot(sp, s);
          return;
        }
        const hosts = list(`${sp}.hosts`, s["hosts"], PLUGIN_LIMITS.netHosts, true);
        if (Array.isArray(s["hosts"]) && hosts.length === 0) bad(`${sp}.hosts`, "required", `${sp}.hosts must name at least one host`);
        const seen = /* @__PURE__ */ new Set();
        hosts.forEach((h, k) => {
          if (seen.has(h)) bad(`${sp}.hosts[${k}]`, "duplicate", `${sp}.hosts[${k}] is listed twice`);
          seen.add(h);
          if (!isNetHost(h)) bad(`${sp}.hosts[${k}]`, "host_invalid", `${sp}.hosts[${k}] must be an exact lowercase DNS name`);
          else if (!net.includes(h)) bad(`${sp}.hosts[${k}]`, "host_not_in_net", `${sp}.hosts[${k}] "${h}" must also be in net`);
        });
      });
    });
  }
  const toolNames = /* @__PURE__ */ new Set();
  const tools = list("tools", raw["tools"], PLUGIN_AGENT_LIMITS.tools, false);
  tools.forEach((t, i) => {
    const p = `tools[${i}]`;
    if (!isObj5(t)) {
      bad(p, "not_object", `${p} must be an object`);
      return;
    }
    fields(p, t, ["name", "label", "description", "inputSchema"]);
    const n2 = t["name"];
    if (typeof n2 !== "string" || !PLUGIN_TOOL_NAME.test(n2)) bad(`${p}.name`, "tool_name_invalid", `${p}.name must be 1 to 64 characters of A-Z, a-z, 0-9, _ and -`);
    else if (toolNames.has(n2)) bad(`${p}.name`, "duplicate", `${p}.name "${n2}" is listed twice`);
    else {
      toolNames.add(n2);
      if (idOk && pluginToolName(id, n2).length > PLUGIN_TOOL_NAME_MAX) bad(`${p}.name`, "tool_name_too_long", `the tool name "${pluginToolName(id, n2)}" must be ${PLUGIN_TOOL_NAME_MAX} characters at most`);
    }
    if (!PLUGIN_TOOL_LABELS.includes(t["label"])) bad(`${p}.label`, "label_invalid", `${p}.label must be one of: ${PLUGIN_TOOL_LABELS.join(", ")}`);
    text(`${p}.description`, t["description"], PLUGIN_AGENT_LIMITS.toolDescriptionChars);
    const sc = t["inputSchema"];
    if (!isObj5(sc) || sc["type"] !== "object") bad(`${p}.inputSchema`, "schema_invalid", `${p}.inputSchema must be a JSON Schema object with "type": "object"`);
    else if (Buffer.byteLength(JSON.stringify(sc), "utf8") > PLUGIN_AGENT_LIMITS.toolSchemaBytes) bad(`${p}.inputSchema`, "schema_too_large", `${p}.inputSchema is larger than ${PLUGIN_AGENT_LIMITS.toolSchemaBytes} bytes`);
  });
  if (isObj5(ports) && portCount === 0 && tools.length === 0 && problems.every((x) => !x.path.startsWith("ports") && !x.path.startsWith("tools"))) {
    bad("ports", "no_ports", "the plugin must implement at least one port (signin, notify, hooks, messages or channels) or offer a tool");
  }
  const names = /* @__PURE__ */ new Set();
  let urlSlots = 0;
  list("secrets", raw["secrets"], PLUGIN_LIMITS.secrets, false).forEach((s, i) => {
    const p = `secrets[${i}]`;
    if (!isObj5(s)) {
      bad(p, "not_object", `${p} must be an object`);
      return;
    }
    fields(p, s, ["name", "label", "hosts", "url", "key"]);
    const n2 = s["name"];
    if (typeof n2 !== "string" || !PLUGIN_SECRET_NAME.test(n2)) bad(`${p}.name`, "secret_name_invalid", `${p}.name must be upper case: A-Z, 0-9 and _, starting with a letter`);
    else if (names.has(n2)) bad(`${p}.name`, "duplicate", `${p}.name "${n2}" is listed twice`);
    else names.add(n2);
    text(`${p}.label`, s["label"], PLUGIN_LIMITS.labelChars);
    if ("key" in s) {
      if ("url" in s) bad(`${p}.url`, "url_with_key", `${p} is a key slot, so it can't be a URL slot`);
      keySlot(p, s);
      return;
    }
    if ("url" in s) {
      if (s["url"] !== true) bad(`${p}.url`, "url_invalid", `${p}.url must be true (or left out)`);
      else if (++urlSlots > PLUGIN_LIMITS.urlSlots) bad(`${p}.url`, "too_many_url_slots", `at most ${PLUGIN_LIMITS.urlSlots} secrets may be URL slots`);
      if ("hosts" in s) bad(`${p}.hosts`, "hosts_with_url", `${p} is a URL slot, so it can't list hosts`);
      return;
    }
    const hosts = list(`${p}.hosts`, s["hosts"], PLUGIN_LIMITS.netHosts, true);
    if (Array.isArray(s["hosts"]) && hosts.length === 0) bad(`${p}.hosts`, "required", `${p}.hosts must name at least one host`);
    const seen = /* @__PURE__ */ new Set();
    hosts.forEach((h, j) => {
      if (seen.has(h)) bad(`${p}.hosts[${j}]`, "duplicate", `${p}.hosts[${j}] is listed twice`);
      seen.add(h);
      if (!isNetHost(h)) bad(`${p}.hosts[${j}]`, "host_invalid", `${p}.hosts[${j}] must be an exact lowercase DNS name`);
      else if (!net.includes(h)) bad(`${p}.hosts[${j}]`, "host_not_in_net", `${p}.hosts[${j}] "${h}" must also be in net`);
    });
  });
  const choices = /* @__PURE__ */ new Map();
  const settingIds = /* @__PURE__ */ new Set();
  const settingSlots = /* @__PURE__ */ new Set();
  list("settings", raw["settings"], PLUGIN_SETTINGS_LIMITS.entries, false).forEach((st, i) => {
    const p = `settings[${i}]`;
    if (!isObj5(st)) {
      bad(p, "not_object", `${p} must be an object`);
      return;
    }
    const type = st["type"];
    const known = PLUGIN_SETTING_TYPES.includes(type);
    if (!known) bad(`${p}.type`, "setting_type_invalid", `${p}.type must be one of: ${PLUGIN_SETTING_TYPES.join(", ")}`);
    fields(p, st, type === "choice" ? ["id", "type", "label", "options"] : type === "secret" ? ["id", "type", "label", "slot", "when"] : ["id", "type", "label", "when"]);
    const sid = st["id"];
    const idGood = typeof sid === "string" && sid.length <= PLUGIN_ID_MAX && PLUGIN_PORT_ID.test(sid);
    if (!idGood) bad(`${p}.id`, "setting_id_invalid", `${p}.id must be a-z, 0-9 and single inner "-", starting with a letter`);
    else if (settingIds.has(sid)) bad(`${p}.id`, "duplicate", `${p}.id "${sid}" is listed twice`);
    text(`${p}.label`, st["label"], PLUGIN_LIMITS.labelChars);
    if (type === "choice") {
      const values = /* @__PURE__ */ new Set();
      let usable = 0;
      const opts = list(`${p}.options`, st["options"], PLUGIN_SETTINGS_LIMITS.optionsMax, true);
      if (Array.isArray(st["options"]) && opts.length < PLUGIN_SETTINGS_LIMITS.optionsMin) bad(`${p}.options`, "too_few", `${p}.options must list ${PLUGIN_SETTINGS_LIMITS.optionsMin} to ${PLUGIN_SETTINGS_LIMITS.optionsMax} options`);
      opts.forEach((op, j) => {
        const q = `${p}.options[${j}]`;
        if (!isObj5(op)) {
          bad(q, "not_object", `${q} must be an object`);
          return;
        }
        fields(q, op, ["value", "label", "needs", "notice"]);
        const v = op["value"];
        if (typeof v !== "string" || v.length > PLUGIN_ID_MAX || !PLUGIN_PORT_ID.test(v)) bad(`${q}.value`, "option_value_invalid", `${q}.value must be a-z, 0-9 and single inner "-", starting with a letter`);
        else if (values.has(v)) bad(`${q}.value`, "duplicate", `${q}.value "${v}" is listed twice`);
        else values.add(v);
        text(`${q}.label`, op["label"], PLUGIN_LIMITS.labelChars);
        if ("notice" in op) text(`${q}.notice`, op["notice"], PLUGIN_SETTINGS_LIMITS.noticeChars);
        if (!("needs" in op)) usable++;
        else if (!PLUGIN_SETTING_NEEDS.includes(op["needs"])) bad(`${q}.needs`, "needs_invalid", `${q}.needs must be one of: ${PLUGIN_SETTING_NEEDS.join(", ")}`);
        else if (cloudChannels === 0) bad(`${q}.needs`, "needs_cloud_channel", `${q} needs the cloud, so some ports.channels entry must name a cloud provider`);
      });
      if (opts.length > 0 && usable === 0) bad(`${p}.options`, "no_usable_option", `${p}.options must have at least one option without needs, for an Orcie that isn't linked`);
      if (idGood && !settingIds.has(sid)) choices.set(sid, values);
    }
    if (type === "secret") {
      const sl = st["slot"];
      if (typeof sl !== "string" || !names.has(sl)) bad(`${p}.slot`, "slot_unknown", `${p}.slot must name one of the top-level secrets`);
      else if (settingSlots.has(sl)) bad(`${p}.slot`, "duplicate", `${p}.slot "${sl}" is filled by another setting`);
      else settingSlots.add(sl);
    }
    if ("when" in st && type !== "choice") {
      const w = st["when"];
      if (!isObj5(w) || Object.keys(w).length === 0) bad(`${p}.when`, "when_invalid", `${p}.when must map an earlier choice's id to one of its values`);
      else for (const [k, v] of Object.entries(w)) {
        const vals = choices.get(k);
        if (!vals) bad(`${p}.when.${k}`, "when_unknown", `${p}.when.${k} must name a choice listed before this setting`);
        else if (typeof v !== "string" || !vals.has(v)) bad(`${p}.when.${k}`, "when_value_unknown", `${p}.when.${k} must be one of that choice's values`);
      }
    }
    if (idGood) settingIds.add(sid);
  });
  if ("oauth" in raw) {
    const oa = raw["oauth"];
    if (!isObj5(oa)) bad("oauth", "not_object", "oauth must be an object");
    else {
      fields("oauth", oa, ["tokenUrl", "scopes"]);
      if (!isTokenUrl(oa["tokenUrl"])) bad("oauth.tokenUrl", "token_url_invalid", "oauth.tokenUrl must be an https URL on port 443 with an exact lowercase DNS name, no user or password, and no secret");
      const scopes = list("oauth.scopes", oa["scopes"], PLUGIN_OAUTH_LIMITS.scopes, true);
      if (Array.isArray(oa["scopes"]) && scopes.length === 0) bad("oauth.scopes", "required", "oauth.scopes must name at least one scope");
      const seen = /* @__PURE__ */ new Set();
      scopes.forEach((sc, i) => {
        if (typeof sc !== "string" || !PLUGIN_OAUTH_SCOPE.test(sc)) bad(`oauth.scopes[${i}]`, "scope_invalid", `oauth.scopes[${i}] must be 1 to ${PLUGIN_OAUTH_LIMITS.scopeChars} printable characters with no space`);
        else if (seen.has(sc)) bad(`oauth.scopes[${i}]`, "duplicate", `oauth.scopes[${i}] is listed twice`);
        seen.add(sc);
      });
    }
  }
  const people = /* @__PURE__ */ new Set();
  list("people", raw["people"], PLUGIN_PEOPLE_GRANTS.length, false).forEach((g, i) => {
    if (!PLUGIN_PEOPLE_GRANTS.includes(g)) bad(`people[${i}]`, "people_invalid", `people[${i}] must be one of: ${PLUGIN_PEOPLE_GRANTS.join(", ")}`);
    else if (people.has(g)) bad(`people[${i}]`, "duplicate", `people[${i}] is listed twice`);
    people.add(g);
  });
  if (!people.has("link")) for (const p of memberAs) bad(p, "member_needs_link", `${p} lists "member", which needs people: ["link"]`);
  if (problems.length > 0) return { ok: false, problems };
  return { ok: true, manifest: raw };
}

// packages/plugin-sdk/src/tar.ts
import { gunzipSync } from "node:zlib";
var BLOCK = 512;
var no3 = (code, detail) => ({ ok: false, code, detail });
var utf8 = new TextDecoder("utf-8", { fatal: true });
function field(h, off, len2) {
  const raw = h.subarray(off, off + len2);
  const end = raw.indexOf(0);
  try {
    return utf8.decode(end < 0 ? raw : raw.subarray(0, end));
  } catch {
    return void 0;
  }
}
function octal(h, off, len2) {
  const s = field(h, off, len2);
  if (s === void 0) return void 0;
  const t = s.replace(/[ ]+$/, "").replace(/^[ ]+/, "");
  if (!/^[0-7]{1,12}$/.test(t)) return void 0;
  return parseInt(t, 8);
}
var isZero = (b) => b.every((x) => x === 0);
function checksumOk(h) {
  const want = octal(h, 148, 8);
  if (want === void 0) return false;
  let sum = 0;
  for (let i = 0; i < BLOCK; i++) sum += i >= 148 && i < 156 ? 32 : h[i];
  return sum === want;
}
function paxRecords(body) {
  const out = /* @__PURE__ */ new Map();
  let i = 0;
  while (i < body.length) {
    const sp = body.indexOf(32, i);
    if (sp < 0 || sp - i > 8) return void 0;
    const lenS = String.fromCharCode(...body.subarray(i, sp));
    if (!/^[1-9][0-9]*$/.test(lenS)) return void 0;
    const len2 = Number(lenS);
    if (i + len2 > body.length || len2 <= sp - i + 1 || body[i + len2 - 1] !== 10) return void 0;
    let rec;
    try {
      rec = utf8.decode(body.subarray(sp + 1, i + len2 - 1));
    } catch {
      return void 0;
    }
    const eq = rec.indexOf("=");
    if (eq <= 0) return void 0;
    out.set(rec.slice(0, eq), rec.slice(eq + 1));
    i += len2;
  }
  return out;
}
function readTar(input) {
  if (input.length > PLUGIN_LIMITS.packageBytes) return no3("too_large", `the package is over ${PLUGIN_LIMITS.packageBytes} bytes`);
  let bytes = input;
  if (input.length >= 2 && input[0] === 31 && input[1] === 139) {
    try {
      bytes = gunzipSync(input, { maxOutputLength: PLUGIN_LIMITS.packageBytes });
    } catch (e) {
      return e.code === "ERR_BUFFER_TOO_LARGE" || e instanceof RangeError ? no3("too_large", `the package unpacks to over ${PLUGIN_LIMITS.packageBytes} bytes`) : no3("gzip_invalid", "the package isn't valid gzip");
    }
  }
  if (bytes.length % BLOCK !== 0) return no3("tar_invalid", "the tar's length isn't a whole number of 512-byte blocks");
  const files = [];
  const fileSet = /* @__PURE__ */ new Set();
  const dirSet = /* @__PURE__ */ new Set();
  let total = 0, entries = 0, pax;
  let off = 0;
  const folded = /* @__PURE__ */ new Map();
  const claim = (p) => {
    const k = foldPath(p);
    const prev = folded.get(k);
    if (prev === void 0) folded.set(k, p);
    else if (prev !== p) return no3("path_case_conflict", `"${p}" and "${prev}" are the same path on a case-insensitive disk`);
    return void 0;
  };
  const addParents = (p) => {
    const segs = p.split("/");
    for (let i = 1; i < segs.length; i++) {
      const parent = segs.slice(0, i).join("/");
      if (fileSet.has(parent)) return no3("path_conflict", `"${p}" is inside "${parent}", which is a file`);
      const c = claim(parent);
      if (c) return c;
      dirSet.add(parent);
    }
    return void 0;
  };
  while (true) {
    if (off + BLOCK > bytes.length) return no3("tar_truncated", "the tar ends without its end marker");
    const h = bytes.subarray(off, off + BLOCK);
    if (isZero(h)) {
      if (pax) return no3("tar_invalid", "a pax header isn't followed by an entry");
      if (!isZero(bytes.subarray(off))) return no3("tar_trailing", "there are bytes after the tar's end marker");
      break;
    }
    if (++entries > PLUGIN_LIMITS.entries * 2) return no3("too_many_entries", `the package has over ${PLUGIN_LIMITS.entries} entries`);
    if (!checksumOk(h)) return no3("tar_checksum", `the header at byte ${off} has a bad checksum`);
    const magic = field(h, 257, 6);
    if (magic !== "ustar" && magic !== "ustar ") return no3("tar_format", "only ustar and pax archives are accepted");
    const type = String.fromCharCode(h[156]);
    let size = octal(h, 124, 12);
    if (size === void 0) return no3("tar_invalid", `the header at byte ${off} has a bad size`);
    const dataStart = off + BLOCK;
    const next = (sz) => dataStart + Math.ceil(sz / BLOCK) * BLOCK;
    if (type === "x" || type === "g") {
      if (size > PLUGIN_LIMITS.manifestBytes) return no3("tar_invalid", "a pax header is too large");
      if (next(size) > bytes.length) return no3("tar_truncated", "the tar ends inside a pax header");
      const recs = paxRecords(bytes.subarray(dataStart, dataStart + size));
      if (!recs) return no3("tar_invalid", "a pax header is malformed");
      if (type === "g") {
        for (const k of recs.keys()) if (k !== "comment") return no3("tar_unsupported", `the global pax key "${k}" isn't supported`);
      } else {
        if (pax) return no3("tar_invalid", "two pax headers in a row");
        if (recs.has("linkpath")) return no3("link", "links aren't allowed in a package");
        for (const k of recs.keys()) if (k.startsWith("GNU.sparse")) return no3("tar_unsupported", "sparse files aren't supported");
        pax = recs;
      }
      off = next(size);
      continue;
    }
    const paxPath = pax?.get("path");
    const paxSize = pax?.get("size");
    pax = void 0;
    if (paxSize !== void 0) {
      if (!/^(0|[1-9][0-9]{0,15})$/.test(paxSize)) return no3("tar_invalid", "a pax size is malformed");
      size = Number(paxSize);
    }
    let name2;
    if (paxPath !== void 0) name2 = paxPath;
    else {
      const base = field(h, 0, 100), prefix = magic === "ustar" ? field(h, 345, 155) : "";
      if (base === void 0 || prefix === void 0) return no3("path_invalid", `the path at byte ${off} isn't UTF-8`);
      name2 = prefix ? `${prefix}/${base}` : base;
    }
    if (type === "1" || type === "2") return no3("link", `"${name2}" is a link; links aren't allowed in a package`);
    if (type === "L" || type === "K") return no3("tar_unsupported", "GNU long names aren't supported; use pax (the default of modern tar)");
    const isDir = type === "5";
    if (!isDir && type !== "0" && type !== "\0" && type !== "7") return no3("tar_unsupported", `"${name2}" has entry type "${type}"; only files and directories are allowed`);
    const raw = isDir && name2.endsWith("/") ? name2.slice(0, -1) : name2;
    const path = safePath(raw);
    if (path === void 0) return no3("path_invalid", `"${name2}" isn't a safe relative path`);
    if (isDir) {
      if (size !== 0) return no3("tar_invalid", `the directory "${path}" has a size`);
      if (fileSet.has(path)) return no3("path_conflict", `"${path}" is both a file and a directory`);
      const r2 = addParents(path) ?? claim(path);
      if (r2) return r2;
      dirSet.add(path);
      off = next(0);
      continue;
    }
    if (fileSet.has(path)) return no3("duplicate_path", `"${path}" appears twice`);
    if (dirSet.has(path)) return no3("path_conflict", `"${path}" is both a file and a directory`);
    const r = addParents(path) ?? claim(path);
    if (r) return r;
    if (files.length >= PLUGIN_LIMITS.entries) return no3("too_many_entries", `the package has over ${PLUGIN_LIMITS.entries} files`);
    total += size;
    if (total > PLUGIN_LIMITS.unpackedBytes) return no3("too_large", `the package's files come to over ${PLUGIN_LIMITS.unpackedBytes} bytes`);
    if (next(size) > bytes.length) return no3("tar_truncated", `the tar ends inside "${path}"`);
    fileSet.add(path);
    files.push({ path, size, data: bytes.subarray(dataStart, dataStart + size) });
    off = next(size);
  }
  return { ok: true, files, dirs: [...dirSet].sort() };
}
function foldPath(p) {
  return p.normalize("NFC").toUpperCase().toLowerCase().normalize("NFC");
}

// packages/plugin-sdk/src/signature.ts
import { createHash as createHash10, createPublicKey as createPublicKey6, sign as sign3, verify as verify3 } from "node:crypto";
var B64U2 = /^[A-Za-z0-9_-]+$/;
var KID2 = /^[A-Za-z0-9_-]{1,64}$/;
var isObj6 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var onlyKeys = (o, keys) => Object.keys(o).every((k) => keys.includes(k));
var sig64 = (s) => {
  if (typeof s !== "string" || !B64U2.test(s)) return void 0;
  const b = Buffer.from(s, "base64url");
  return b.length === 64 && b.toString("base64url") === s ? b : void 0;
};
var sha256Hex = (bytes) => createHash10("sha256").update(bytes).digest("hex");
function ed25519PublicKey(x) {
  if (typeof x !== "string" || !B64U2.test(x)) return void 0;
  const raw = Buffer.from(x, "base64url");
  if (raw.length !== 32 || raw.toString("base64url") !== x) return void 0;
  try {
    return createPublicKey6({ key: { kty: "OKP", crv: "Ed25519", x }, format: "jwk" });
  } catch {
    return void 0;
  }
}
function ed25519Raw(key) {
  const pub = key.type === "private" ? createPublicKey6(key) : key;
  const jwk = pub.export({ format: "jwk" });
  if (jwk.crv !== "Ed25519" || typeof jwk.x !== "string") throw new Error("not an Ed25519 key");
  return jwk.x;
}
function parseSignatureFile(bytes) {
  if (bytes.length > PLUGIN_LIMITS.signatureBytes) return void 0;
  let v;
  try {
    v = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return void 0;
  }
  if (!isObj6(v) || !onlyKeys(v, ["v", "author", "orcie"]) || v["v"] !== 1) return void 0;
  const a = v["author"], o = v["orcie"];
  if (!isObj6(a) || !onlyKeys(a, ["key", "sig"]) || typeof a["key"] !== "string" || typeof a["sig"] !== "string") return void 0;
  if (o !== void 0 && (!isObj6(o) || !onlyKeys(o, ["kid", "sig"]) || typeof o["kid"] !== "string" || typeof o["sig"] !== "string")) return void 0;
  return v;
}
function verifyPackageSignatures(o) {
  if (o.signature === void 0) {
    if (o.pinnedAuthorKey !== void 0) return { ok: false, code: "author_key_missing", detail: "this plugin was installed signed by its author, and this package isn't signed" };
    return { ok: true, badge: "unsigned" };
  }
  const f = parseSignatureFile(o.signature);
  if (!f) return { ok: false, code: "signature_malformed", detail: "the signature file isn't a valid v1 plugin signature" };
  const authorKey = ed25519PublicKey(f.author.key);
  const authorSig = sig64(f.author.sig);
  if (!authorKey || !authorSig) return { ok: false, code: "signature_malformed", detail: "the author key or signature isn't valid Ed25519" };
  if (!verify3(null, Buffer.from(pluginAuthorMessage(o.id, o.version, o.digest)), authorKey, authorSig)) {
    return { ok: false, code: "author_signature_invalid", detail: "the author's signature doesn't match this package" };
  }
  if (o.pinnedAuthorKey !== void 0 && o.pinnedAuthorKey !== f.author.key) {
    return { ok: false, code: "author_key_changed", detail: "this package is signed by a different author key than the installed version" };
  }
  if (!f.orcie) return { ok: true, badge: "unverified", authorKey: f.author.key };
  const unverified = (reason) => ({ ok: true, badge: "unverified", authorKey: f.author.key, reason });
  const kid = f.orcie.kid;
  const key = KID2.test(kid) ? (o.orcieKeys ?? []).find((k) => k.kid === kid) : void 0;
  if (!key) return unverified("orcie_unknown_kid");
  const orcieSig = sig64(f.orcie.sig);
  if (!orcieSig || !verify3(null, Buffer.from(pluginOrcieMessage(o.id, o.version, o.digest, f.author.key)), key.key, orcieSig)) {
    return unverified("orcie_signature_invalid");
  }
  return { ok: true, badge: "verified", authorKey: f.author.key, orcieKid: kid };
}
function signPackage(o) {
  const digest = sha256Hex(o.bytes);
  const sig = sign3(null, Buffer.from(pluginAuthorMessage(o.id, o.version, digest)), o.privateKey).toString("base64url");
  return { v: 1, author: { key: ed25519Raw(o.privateKey), sig } };
}
var encodeSignatureFile = (f) => Buffer.from(`${JSON.stringify(f)}
`);

// packages/plugin-sdk/src/package.ts
function checkPackage(bytes, o = {}) {
  const tar = readTar(bytes);
  if (!tar.ok) return tar;
  const mf = tar.files.find((f) => f.path === PLUGIN_MANIFEST_FILE);
  if (!mf) return { ok: false, code: "manifest_missing", detail: `the package has no ${PLUGIN_MANIFEST_FILE} at its root` };
  if (mf.size > PLUGIN_LIMITS.manifestBytes) return { ok: false, code: "manifest_too_large", detail: `${PLUGIN_MANIFEST_FILE} is over ${PLUGIN_LIMITS.manifestBytes} bytes` };
  let raw;
  try {
    raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(mf.data));
  } catch {
    return { ok: false, code: "manifest_json", detail: `${PLUGIN_MANIFEST_FILE} isn't valid UTF-8 JSON` };
  }
  const m = validateManifest(raw, { api: o.api });
  if (!m.ok) return { ok: false, code: "manifest_invalid", detail: m.problems.map((p) => p.message).join("; "), problems: m.problems };
  const manifest = m.manifest;
  if (!tar.files.some((f) => f.path === manifest.entry)) return { ok: false, code: "entry_missing", detail: `the entry "${manifest.entry}" isn't a file in the package` };
  const digest = sha256Hex(bytes);
  const s = verifyPackageSignatures({ id: manifest.id, version: manifest.version, digest, signature: o.signature, orcieKeys: o.orcieKeys, pinnedAuthorKey: o.pinnedAuthorKey });
  if (!s.ok) return s;
  return {
    ok: true,
    manifest,
    digest,
    files: tar.files,
    badge: s.badge,
    ...s.authorKey !== void 0 ? { authorKey: s.authorKey } : {},
    ...s.orcieKid !== void 0 ? { orcieKid: s.orcieKid } : {},
    ...s.reason !== void 0 ? { reason: s.reason } : {}
  };
}

// packages/plugin-sdk/src/pack.ts
import { readdirSync as readdirSync3, readFileSync as readFileSync13, statSync as statSync8 } from "node:fs";
import { join as join19, relative as relative4 } from "node:path";
import { gzipSync } from "node:zlib";
var PLUGIN_DEV_ONLY = [
  /^README(\..+)?\.md$/,
  /^try\.mjs$/,
  /^test\//,
  /^node_modules\//,
  /^package(-lock)?\.json$/,
  /\.orcieplugin$/,
  /\.sig$/,
  /^releases\//,
  /^author\.json$/
];
function pluginFiles(dir) {
  return listFiles(dir).filter((f) => !PLUGIN_DEV_ONLY.some((re) => re.test(f)));
}
function packPlugin(dir) {
  return packTar(dir, pluginFiles(dir));
}
function packTar(dir, files) {
  const blocks = [];
  const header = (name2, size, type, mode) => {
    const h = Buffer.alloc(512);
    const octal2 = (off, len2, n2) => {
      h.write(`${n2.toString(8).padStart(len2 - 1, "0")}\0`, off, len2, "ascii");
    };
    h.write(name2, 0, 100, "utf8");
    octal2(100, 8, mode);
    octal2(108, 8, 0);
    octal2(116, 8, 0);
    octal2(124, 12, size);
    octal2(136, 12, 0);
    h.write(type, 156, 1, "ascii");
    h.write("ustar\x0000", 257, 8, "ascii");
    h.fill(32, 148, 156);
    let sum = 0;
    for (const b of h) sum += b;
    h.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148, 8, "ascii");
    blocks.push(h);
  };
  const body = (data) => {
    blocks.push(data, Buffer.alloc((512 - data.length % 512) % 512));
  };
  for (const f of [...files].sort()) {
    const data = readFileSync13(join19(dir, f));
    if (Buffer.byteLength(f) > 100) {
      const rest2 = ` path=${f}
`;
      const restLen = Buffer.byteLength(rest2);
      let n2 = restLen;
      while (n2 !== restLen + String(n2).length) n2 = restLen + String(n2).length;
      const rec = Buffer.from(`${n2}${rest2}`);
      header("PaxHeader", rec.length, "x", 420);
      body(rec);
    }
    header(Buffer.byteLength(f) > 100 ? "long-path" : f, data.length, "0", statSync8(join19(dir, f)).mode & 73 ? 493 : 420);
    body(data);
  }
  blocks.push(Buffer.alloc(1024));
  const gz = gzipSync(Buffer.concat(blocks), { level: 9 });
  gz[9] = 3;
  return new Uint8Array(gz.buffer, gz.byteOffset, gz.length);
}
function listFiles(dir, base = dir) {
  const out = [];
  for (const name2 of readdirSync3(dir).sort()) {
    const p = join19(dir, name2);
    if (statSync8(p).isDirectory()) out.push(...listFiles(p, base));
    else out.push(relative4(base, p).split("\\").join("/"));
  }
  return out;
}

// packages/plugin-sdk/src/runtime.ts
var PAIR_CODE_IN_TEXT = new RegExp(`(?<![A-Za-z0-9-])${PLUGIN_CHANNEL_PAIR_CODE.source.replace(/^\^|\$$/g, "")}(?![A-Za-z0-9])`);

// packages/plugin-sdk/src/cli.ts
import { createPrivateKey as createPrivateKey3, generateKeyPairSync as generateKeyPairSync2 } from "node:crypto";
import { existsSync as existsSync15, mkdirSync as mkdirSync12, readdirSync as readdirSync4, readFileSync as readFileSync14, writeFileSync as writeFileSync11 } from "node:fs";
import { basename as basename3, dirname as dirname6, isAbsolute as isAbsolute3, join as join20, resolve as resolve3 } from "node:path";
var AUTHOR_KEY_FILE = join20(".config", "orcie", "plugin-author.key");
var PLUGIN_CLI_USAGE = [
  "Usage: orcie plugin keygen [--key <file>]",
  "       orcie plugin pack <dir> [--out <file>]",
  "       orcie plugin publish <dir> [--key <file>] [--no-pr]"
].join("\n");
var RELEASE = /^(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})$/;
var triple = (v) => {
  const m = RELEASE.exec(v);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : void 0;
};
var cmp2 = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
function versionRule(version2, published) {
  const v = triple(version2);
  if (!v) return { code: "version_invalid", detail: `version "${version2}" must be a plain X.Y.Z, with no prerelease or build tag` };
  const all = published.map(triple).filter((t) => t !== void 0);
  if (all.some((p) => cmp2(p, v) === 0)) return { code: "version_exists", detail: `${version2} is already published` };
  const sameMajor = all.filter((p) => p[0] === v[0]);
  const above = (sameMajor.length > 0 ? sameMajor : all).filter((p) => cmp2(p, v) > 0);
  if (above.length > 0) {
    const top = above.sort(cmp2).at(-1).join(".");
    return {
      code: "version_backwards",
      detail: sameMajor.length > 0 ? `${version2} is below ${top}, already published in that major` : `a new major must be above every published version, and ${top} is published`
    };
  }
  return void 0;
}
function publishedState(dir) {
  const rel = join20(dir, "releases");
  const versions = existsSync15(rel) ? readdirSync4(rel).filter((f) => f.endsWith(".sig")).map((f) => f.slice(0, -4)).filter((v) => triple(v) !== void 0).sort((a2, b) => cmp2(triple(a2), triple(b))) : [];
  const af = join20(dir, "author.json");
  if (!existsSync15(af)) {
    if (versions.length > 0) return { ok: false, code: "author_json_missing", detail: "releases/ has versions but there is no author.json with the author key" };
    return { ok: true, versions };
  }
  let a;
  try {
    a = JSON.parse(readFileSync14(af, "utf8"));
  } catch {
    a = void 0;
  }
  const key = typeof a === "object" && a !== null && a["v"] === 1 ? a["key"] : void 0;
  if (typeof key !== "string" || !ed25519PublicKey(key)) return { ok: false, code: "author_json_invalid", detail: 'author.json must be {"v":1,"key":"<Ed25519 public key, base64url>"}' };
  return { ok: true, versions, authorKey: key };
}
function runPluginCli(args, io) {
  const [cmd2, ...rest2] = args;
  if (cmd2 === void 0 || cmd2 === "help" || cmd2 === "--help" || cmd2 === "-h") {
    io.out(PLUGIN_CLI_USAGE);
    return cmd2 === void 0 ? 1 : 0;
  }
  const opts = parseArgs(rest2, cmd2 === "keygen" ? ["--key"] : cmd2 === "pack" ? ["--out"] : cmd2 === "publish" ? ["--key"] : [], cmd2 === "publish" ? ["--no-pr"] : []);
  if (typeof opts === "string" || !["keygen", "pack", "publish"].includes(cmd2)) {
    io.err(typeof opts === "string" ? `orcie plugin ${cmd2}: ${opts}` : `unknown command: plugin ${cmd2}`);
    io.out(PLUGIN_CLI_USAGE);
    return 1;
  }
  const path = (p) => isAbsolute3(p) ? p : resolve3(io.cwd, p);
  const keyPath = opts.values["--key"] !== void 0 ? path(opts.values["--key"]) : join20(io.home, AUTHOR_KEY_FILE);
  if (cmd2 === "keygen") {
    if (opts.positional.length > 0) return usage(io);
    return keygen(keyPath, io);
  }
  if (opts.positional.length !== 1) return usage(io);
  const dir = path(opts.positional[0]);
  if (cmd2 === "pack") return pack(dir, opts.values["--out"] !== void 0 ? path(opts.values["--out"]) : void 0, io);
  return publish(dir, keyPath, !opts.flags.has("--no-pr"), io);
}
function parseArgs(args, valued, bare) {
  const positional = [];
  const values = {};
  const flags = /* @__PURE__ */ new Set();
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith("-")) {
      positional.push(a);
      continue;
    }
    const eq = a.indexOf("=");
    const name2 = eq >= 0 ? a.slice(0, eq) : a;
    if (valued.includes(name2)) {
      const v = eq >= 0 ? a.slice(eq + 1) : args[++i];
      if (v === void 0 || v === "") return `${name2} needs a value`;
      values[name2] = v;
    } else if (bare.includes(a)) {
      flags.add(a);
    } else {
      return `unknown option ${a}`;
    }
  }
  return { positional, values, flags };
}
var usage = (io) => {
  io.out(PLUGIN_CLI_USAGE);
  return 1;
};
var refuse = (io, r) => {
  io.err(`refused (${r.code}): ${r.detail}`);
  return 1;
};
function keygen(file, io) {
  const { privateKey } = generateKeyPairSync2("ed25519");
  mkdirSync12(dirname6(file), { recursive: true, mode: 448 });
  try {
    writeFileSync11(file, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 384, flag: "wx" });
  } catch (e) {
    if (e.code === "EEXIST") return refuse(io, { code: "key_exists", detail: `${file} is already there; it is not overwritten` });
    throw e;
  }
  io.out(`Wrote your plugin author key to ${file}. Keep it private and backed up: every later version of your plugins must be signed with it.`);
  io.out(`Public key: ${ed25519Raw(privateKey)}`);
  return 0;
}
function build(dir) {
  if (!existsSync15(dir)) return { ok: false, code: "no_folder", detail: `${dir} isn't there` };
  const bytes = packPlugin(dir);
  const c = checkPackage(bytes);
  if (!c.ok) return { ok: false, code: c.code, detail: c.detail };
  return { ok: true, bytes, id: c.manifest.id, version: c.manifest.version };
}
function pack(dir, outFile, io) {
  const b = build(dir);
  if (!b.ok) return refuse(io, b);
  const file = outFile ?? join20(io.cwd, `${b.id}-${b.version}.orcieplugin`);
  writeFileSync11(file, b.bytes);
  io.out(`Wrote ${file} (${b.bytes.length} bytes).`);
  return 0;
}
function loadKey(file) {
  if (!existsSync15(file)) return { ok: false, code: "no_key", detail: `there is no author key at ${file}. Make one with: orcie plugin keygen` };
  let key;
  try {
    key = createPrivateKey3(readFileSync14(file));
  } catch {
    return { ok: false, code: "key_invalid", detail: `${file} isn't a private key` };
  }
  if (key.asymmetricKeyType !== "ed25519") return { ok: false, code: "key_invalid", detail: `${file} isn't an Ed25519 key` };
  return { ok: true, key };
}
function publish(dir, keyFile, pr, io) {
  const b = build(dir);
  if (!b.ok) return refuse(io, b);
  const { id, version: version2, bytes } = b;
  if (basename3(dirname6(dir)) !== "plugins") {
    return refuse(io, { code: "not_in_checkout", detail: `publish runs on a plugins/<folder> in an orcie-plugins checkout, and ${dir} isn't one` });
  }
  const folder = basename3(dir);
  const repo = dirname6(dirname6(dir));
  const state = publishedState(dir);
  if (!state.ok) return refuse(io, state);
  const rule = versionRule(version2, state.versions);
  if (rule) return refuse(io, rule);
  const k = loadKey(keyFile);
  if (!k.ok) return refuse(io, k);
  const pub = ed25519Raw(k.key);
  if (state.authorKey !== void 0 && state.authorKey !== pub) {
    return refuse(io, { code: "author_key_changed", detail: `${id} is published with author key ${state.authorKey}, and ${keyFile} is another key` });
  }
  const sig = encodeSignatureFile(signPackage({ id, version: version2, bytes, privateKey: k.key }));
  const c = checkPackage(bytes, { signature: sig, pinnedAuthorKey: state.authorKey ?? pub });
  if (!c.ok) return refuse(io, c);
  mkdirSync12(join20(dir, "releases"), { recursive: true });
  writeFileSync11(join20(dir, "releases", `${version2}.sig`), sig);
  if (state.authorKey === void 0) writeFileSync11(join20(dir, "author.json"), `${JSON.stringify({ v: 1, key: pub })}
`);
  io.out(`Signed ${id} ${version2} (sha256 ${c.digest}) and wrote plugins/${folder}/releases/${version2}.sig${state.authorKey === void 0 ? ` and plugins/${folder}/author.json` : ""}.`);
  const branch = `publish/${id}-${version2}`;
  const title = `${id} ${version2}`;
  const steps = [
    ["git", ["checkout", "-b", branch]],
    ["git", ["add", "--", `plugins/${folder}`]],
    ["git", ["commit", "-m", title]],
    ["git", ["push", "-u", "origin", branch]],
    ["gh", ["pr", "create", "--title", title, "--body", `Publishes ${id} ${version2}. CI rebuilds the package from this source and checks the signature (plugin-store.md \xA74.3).`]]
  ];
  const show = (s) => [s[0], ...s[1].filter((a) => a !== "--").map(quote)].join(" ");
  const printRest = (from) => {
    io.out(`In ${repo}, run:`);
    for (const s of steps.slice(from)) io.out(`  ${show(s)}`);
  };
  if (!pr || io.run("gh", ["--version"], repo).status !== 0) {
    printRest(0);
    return 0;
  }
  for (let i = 0; i < steps.length; i++) {
    const [cmd2, a] = steps[i];
    if (io.run(cmd2, a, repo).status !== 0) {
      io.err(`${show(steps[i])} failed.`);
      printRest(i);
      return 1;
    }
  }
  return 0;
}
var quote = (s) => /^[\w./@:=+-]+$/.test(s) ? s : `'${s.replace(/'/g, "'\\''")}'`;

// packages/server/src/cli/orcie.ts
import { cpus, homedir as homedir3, release, tmpdir as tmpdir2, totalmem, userInfo } from "node:os";
import { delimiter as delimiter2 } from "node:path";

// packages/server/src/cli/stack.ts
import { createHash as createHash11 } from "node:crypto";
import { dirname as dirname7, join as join21 } from "node:path";
var NAME = /^[a-z][a-z0-9-]{0,19}$/;
function argStack(argv) {
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x.startsWith("--stack=")) return x.slice(8);
    if (x === "--stack") {
      const v = argv[i + 1];
      if (v === void 0 || v.startsWith("-")) throw new Error("--stack needs a name: --stack=<name> or --stack <name>");
      return v;
    }
    if (x.startsWith("--stack")) throw new Error(`${x} is not an option: use --stack=<name> or --stack <name>`);
  }
  return void 0;
}
function withoutStack(argv) {
  const out = [];
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x.startsWith("--stack=")) continue;
    if (x === "--stack") {
      i++;
      continue;
    }
    out.push(x);
  }
  return out;
}
function stackOf(env, argv) {
  const raw = argStack(argv) ?? env["ORCIE_STACK"];
  if (raw === void 0 || raw === "") return void 0;
  if (!NAME.test(raw)) throw new Error(`stack name "${raw}" is not valid: use 1 to 20 lowercase letters, digits or dashes, starting with a letter`);
  if (raw === "main" || raw === "default") throw new Error(`"${raw}" is the main stack: leave --stack out to use it`);
  return raw;
}
function stackLayout(name2, mainDataDir2) {
  const h = createHash11("sha256").update(name2).digest().readUInt16BE(0);
  const port = 18e3 + h % 1e3 * 2;
  return { name: name2, dataDir: join21(dirname7(mainDataDir2), `stack-${name2}`), port, peerPort: port + 1 };
}
function stackRefusal(stack2, cmd2, flags) {
  if (!stack2) return void 0;
  const blocked = ["autostart", "watch", "update"].includes(cmd2 ?? "") || (cmd2 === "setup" || cmd2 === "uninstall") && flags.includes("--server");
  return blocked ? `orcie ${cmd2} is not available on a --stack: it acts on the main Orcie. Leave --stack out.` : void 0;
}

// packages/server/src/cli/update.ts
import { basename as basename4, dirname as dirname8, join as join22 } from "node:path";
var NPM_NAME = "@automapal/orcie";
var VERSION = /^(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})$/;
var validVersion = (v) => typeof v === "string" && VERSION.test(v);
function newer(a, b) {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}
function installKind(p) {
  if (p.exists(p.serverEnv)) return "server";
  if (!p.exists(join22(p.root, "RELEASE"))) return "clone";
  try {
    if (JSON.parse(p.read(join22(p.root, "package.json")) ?? "").name === NPM_NAME) return "npm";
  } catch {
  }
  if (p.root.split(/[\\/]/).includes("Caskroom")) return "brew";
  return "release";
}
function npmPrefixOf(root2, platform2) {
  const scope = dirname8(root2);
  if (basename4(root2) !== "orcie" || basename4(scope) !== "@automapal" || basename4(dirname8(scope)) !== "node_modules") return void 0;
  const above = dirname8(dirname8(scope));
  if (platform2 === "win32") return above;
  return basename4(above) === "lib" ? dirname8(above) : void 0;
}
function currentVersion(read, root2) {
  const v = (read(join22(root2, "RELEASE")) ?? "").split("\n")[0]?.trim();
  return validVersion(v) ? v : void 0;
}
var OTHER = {
  server: "This is a server install. Update it with: sudo orcie upgrade",
  release: "Run the install command again to update this Orcie.",
  clone: "This Orcie runs from a source checkout. Update it with: git pull && ./orcie up"
};
async function update(d, o = {}) {
  if (d.kind === "brew") {
    if (o.check) {
      d.log("This Orcie was installed with Homebrew; `orcie update` runs: brew upgrade --cask orcie");
      return 0;
    }
    return d.brewUpgrade();
  }
  if (d.kind !== "npm") {
    d.log(OTHER[d.kind]);
    return o.check ? 0 : 1;
  }
  const prefix = npmPrefixOf(d.root, d.platform);
  if (!prefix) {
    d.log("This npm copy of Orcie is not a global install (npm i -g @automapal/orcie), so it can't update itself.");
    return 1;
  }
  const latest = await d.latest();
  if (!latest) {
    d.log("Could not read the newest version from the npm registry. Check the connection and try again.");
    return 1;
  }
  d.writeCache({ checkedAt: d.now(), latest });
  const current = d.current ?? "0.0.0";
  if (!newer(latest, current)) {
    d.log(`Orcie ${current} is the newest version.`);
    return 0;
  }
  if (o.check) {
    d.log(`Orcie ${latest} is available (this is ${current}). Update with: orcie update`);
    return 0;
  }
  d.log(`Updating Orcie ${current} to ${latest} ...`);
  const rc = await d.install(prefix, latest);
  if (rc !== 0) {
    d.log(`npm could not install ${NPM_NAME}@${latest} (exit ${rc}); Orcie ${current} is unchanged.`);
    return rc;
  }
  d.log(`Orcie ${latest} is installed. Your data is kept.`);
  if (!await d.running()) return 0;
  d.log("Restarting Orcie on the new version once no agent is working ...");
  const restarted = await d.restart();
  if (await d.healthy()) {
    if (restarted === 0) {
      d.log(`Orcie ${latest} is running.`);
      return 0;
    }
    d.log(`Orcie ${latest} is installed but the server was not restarted yet. Run \`orcie restart\` when the agents are done.`);
    return restarted;
  }
  if (!d.current) {
    d.log(`Orcie ${latest} did not start, and the previous version isn't known, so it can't be put back. See: orcie logs`);
    return 1;
  }
  d.log(`Orcie ${latest} did not start. Putting ${current} back ...`);
  if (await d.install(prefix, current) !== 0) {
    d.log(`npm could not reinstall ${NPM_NAME}@${current}. Install it with: npm i -g ${NPM_NAME}@${current}`);
    return 1;
  }
  if (await d.restart() === 0 && await d.healthy()) {
    d.log(`Orcie ${current} is running again. ${latest} is not installed; see: orcie logs`);
    return 1;
  }
  d.log(`Orcie ${current} is reinstalled but did not start either. See: orcie doctor`);
  return 1;
}
var CHECK_EVERY_MS2 = 24 * 36e5;
var cacheFile = (dataDir2) => join22(dataDir2, "update-check.json");
function parseCache(text) {
  try {
    const j = JSON.parse(text ?? "");
    if (typeof j.checkedAt === "number" && Number.isFinite(j.checkedAt) && validVersion(j.latest)) return { checkedAt: j.checkedAt, latest: j.latest };
  } catch {
  }
  return void 0;
}
function updateNotice(d) {
  if (d.kind !== "npm" || d.disabled || !d.current) return;
  const c = d.cache;
  if (!c || d.now() - c.checkedAt >= CHECK_EVERY_MS2 || c.checkedAt > d.now()) d.refresh();
  if (c && newer(c.latest, d.current)) d.log(`Orcie ${c.latest} is available (this is ${d.current}). Update with: orcie update`);
}
async function waitHealthy(probe2, sleep, o = {}) {
  const tries = o.tries ?? 30, stable = o.stable ?? 3, every = o.everyMs ?? 2e3;
  let ok = 0;
  for (let i = 0; i < tries; i++) {
    ok = await probe2() ? ok + 1 : 0;
    if (ok >= stable) return true;
    await sleep(every);
  }
  return false;
}

// packages/server/src/cli/update-npm.ts
import { execFile as execFile2, spawn as spawn2 } from "node:child_process";
import { existsSync as existsSync16, mkdirSync as mkdirSync13, readFileSync as readFileSync15, writeFileSync as writeFileSync12 } from "node:fs";
import { dirname as dirname9, join as join23 } from "node:path";
import { fileURLToPath } from "node:url";
function npmCommand(execPath = process.execPath, platform2 = process.platform, exists = existsSync16) {
  if (platform2 === "win32") {
    const local2 = join23(dirname9(execPath), "npm.cmd");
    return { cmd: exists(local2) ? `"${local2}"` : "npm.cmd", shell: true };
  }
  const local = join23(dirname9(execPath), "npm");
  return { cmd: exists(local) ? local : "npm", shell: false };
}
function npmLatest(timeoutMs = 15e3) {
  const { cmd: cmd2, shell } = npmCommand();
  return new Promise((done) => {
    execFile2(cmd2, ["view", `${NPM_NAME}@latest`, "version", "--json"], { shell, timeout: timeoutMs, maxBuffer: 64 * 1024, windowsHide: true }, (err, stdout) => {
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
function npmInstall(prefix, version2) {
  if (!validVersion(version2)) return Promise.resolve(2);
  const { cmd: cmd2, shell } = npmCommand();
  if (shell && /["%&|<>^!\r\n]/.test(prefix)) return Promise.resolve(2);
  const args = ["install", "--global", "--prefix", shell ? `"${prefix}"` : prefix, `${NPM_NAME}@${version2}`, "--no-audit", "--no-fund"];
  return new Promise((done) => {
    const p = spawn2(cmd2, args, { shell, stdio: "inherit", windowsHide: true });
    p.on("error", () => done(1));
    p.on("exit", (code) => done(code ?? 1));
  });
}
function readCacheText(dataDir2) {
  try {
    return readFileSync15(cacheFile(dataDir2), "utf8");
  } catch {
    return void 0;
  }
}
function writeCache(dataDir2, c) {
  try {
    mkdirSync13(dataDir2, { recursive: true });
    const tmp = `${cacheFile(dataDir2)}.${process.pid}.tmp`;
    writeFileSync12(tmp, JSON.stringify(c), { mode: 384 });
    renameWithRetry(tmp, cacheFile(dataDir2));
  } catch {
  }
}
function refreshInBackground(dataDir2, script = join23(dirname9(fileURLToPath(import.meta.url)), "update-check.js")) {
  try {
    const p = spawn2(process.execPath, selfArgs(script, [dataDir2]), { detached: true, stdio: "ignore", windowsHide: true });
    p.on("error", () => {
    });
    p.unref();
  } catch {
  }
}

// packages/server/src/cli/orcie.ts
var root = resolve4(dirname10(fileURLToPath2(import.meta.url)), "../../../..");
if (process.platform === "darwin") {
  const have = (process.env["PATH"] ?? "").split(delimiter2);
  process.env["PATH"] = [...have, ...BREW_BIN_DIRS.filter((d) => !have.includes(d))].filter(Boolean).join(delimiter2);
}
var testBuild = existsSync17(join24(root, "TEST-BUILD")) || binaryIsTestBuild();
var workspaceId = process.env["ORCIE_WORKSPACE"] ?? "default";
var mainDataDir = resolve4(process.env["ORCIE_DATA_DIR"] ?? join24(root, ".data/local"));
var stack = (() => {
  try {
    const n2 = stackOf(process.env, process.argv.slice(2));
    return n2 ? stackLayout(n2, mainDataDir) : void 0;
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
})();
var dataDir = stack?.dataDir ?? mainDataDir;
if (stack) process.env["ORCIE_DATA_DIR"] = dataDir;
var credentials = openFileCredentials(dataDir, workspaceId);
var dockerNamespace = (() => {
  try {
    const j = JSON.parse(readFileSync16(join24(dataDir, "settings.json"), "utf8"));
    if (typeof j.dockerNamespace === "string" && /^[a-z0-9]{1,40}$/.test(j.dockerNamespace)) return j.dockerNamespace;
  } catch {
  }
  return namespaceFor(dataDir);
})();
var runtime = createDockerRuntime({ workspaceId: dockerNamespace });
async function http(method, url3, headers = {}, o = {}) {
  try {
    const body = o.json === void 0 ? {} : { body: JSON.stringify(o.json), headers: { ...headers, "content-type": "application/json" } };
    const r = await fetch(url3, { method, headers, ...body, signal: AbortSignal.timeout(o.timeoutMs ?? 2e3) });
    return { status: r.status, body: await r.json().catch(() => void 0) };
  } catch {
    return void 0;
  }
}
async function askHidden(prompt = "Paste the token printed by the Claude tool, then press Enter (it is not shown): ") {
  if (!process.stdin.isTTY) return void 0;
  const muted = new Writable({ write(_c, _e, cb) {
    cb();
  } });
  process.stdout.write(prompt);
  const rl = createInterface({ input: process.stdin, output: muted, terminal: true });
  try {
    return (await rl.question("")).trim() || void 0;
  } finally {
    rl.close();
    process.stdout.write("\n");
  }
}
function buildIdOf(dir) {
  const rel = join24(dir, "RELEASE");
  if (existsSync17(rel)) {
    const [v, c] = readFileSync16(rel, "utf8").split("\n").map((x) => x.trim());
    return /^[0-9A-Za-z.-]{1,40}$/.test(v ?? "") && /^[0-9a-f]{7,40}$/.test(c ?? "") ? `${v}+${c}` : void 0;
  }
  try {
    const c = execFileSync2("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return /^[0-9a-f]{40}$/.test(c) ? `dev+${c}` : void 0;
  } catch {
    return void 0;
  }
}
var deps = {
  buildId: buildIdOf(root),
  // D139(c): ORCIE_NODE_IMAGE, ORCIE_NPM_REGISTRY, ORCIE_APT_MIRROR, ORCIE_PROTOC_BASE, ORCIE_FFMPEG_BASE, ORCIE_WHISPER_SRC_BASE,
  // ORCIE_WHISPER_BASE for the image builds.
  ...stack ? { stack: { name: stack.name, port: stack.port, peerPort: stack.peerPort } } : {},
  mirrors: mirrorsFromEnv(process.env),
  // Owner #581: a release pulls its prebuilt images; ORCIE_IMAGE_REGISTRY moves it, `off` (or any mirror setting) builds here.
  // #643 step 5: a test build is a package with a TEST-BUILD file, or a single binary with a test-build asset.
  ...imageRegistryOf(process.env, existsSync17(join24(root, "RELEASE")), testBuild),
  // #643 [automapal-orcie-be-4]: the single binary's image build files (it has no checkout).
  imageContext: imageContextOf(process.env, root),
  ...process.env["ORCIE_IMAGE_CONTEXT"] ? { imageContextSet: process.env["ORCIE_IMAGE_CONTEXT"] } : {},
  root,
  prebuilt: existsSync17(join24(root, "RELEASE")),
  testBuild,
  dataDir,
  workspaceId,
  credentials,
  runtime,
  log: (l) => console.log(l),
  cloudName: () => readCloudName(dataDir),
  cloudCert: () => readInstanceCert(),
  interactive: process.stdin.isTTY === true && process.stdout.isTTY === true,
  ask: async (q, fallback) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      return (await rl.question(`${q} [${fallback}]: `)).trim() || fallback;
    } finally {
      rl.close();
    }
  },
  confirm: async (q, fallback) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const a = (await rl.question(`${q} [${fallback ? "Y/n" : "y/N"}]: `)).trim().toLowerCase();
      return a === "" ? fallback : a.startsWith("y");
    } finally {
      rl.close();
    }
  },
  run: (cmd2, args, opts = {}) => new Promise((res) => {
    const plan = spawnPlan(cmd2, args, process.platform, (n2) => findOnPath(n2, { os: process.platform, path: process.env["PATH"] ?? "", pathext: process.env["PATHEXT"], exists: existsSync17 }));
    if (!plan) {
      res({ code: 126, stdout: "", stderr: `${cmd2}: refused, an argument has characters the Windows command shell would read
` });
      return;
    }
    const child = spawn3(plan.cmd, [...plan.args], { cwd: opts.cwd, shell: plan.shell, windowsHide: true, stdio: opts.inherit ? "inherit" : ["ignore", "pipe", "pipe"] });
    let stdout = "", stderr = "";
    child.stdout?.on("data", (d) => {
      stdout = (stdout + d.toString()).slice(-2e4);
    });
    child.stderr?.on("data", (d) => {
      stderr = (stderr + d.toString()).slice(-2e4);
    });
    const timer = opts.timeoutMs !== void 0 ? setTimeout(() => {
      child.kill("SIGKILL");
      res({ code: 124, stdout, stderr });
    }, opts.timeoutMs) : void 0;
    child.on("error", () => {
      clearTimeout(timer);
      res({ code: 127, stdout, stderr });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      res({ code: code ?? 1, stdout, stderr });
    });
  }),
  portFree: (port) => new Promise((res) => {
    const s = createServer2();
    s.once("error", () => res(false));
    s.listen(port, "127.0.0.1", () => s.close(() => res(true)));
  }),
  get: (url3, headers, o) => http("GET", url3, headers, o),
  post: (url3, headers, o) => http("POST", url3, headers, o),
  mayNotStart: () => serverStartRefusal(process.env),
  spawnServer: (env) => {
    mkdirSync14(dataDir, { recursive: true, mode: 448 });
    const fd = openSync3(logFile(deps), "a", 384);
    const child = spawn3(process.execPath, selfArgs(join24(root, "packages/server/dist/main.js")), {
      // windowsHide: a detached child gets its own console window on Windows otherwise (Windows audit B4).
      cwd: root,
      detached: true,
      windowsHide: true,
      stdio: ["ignore", fd, fd],
      // Nothing else from this shell is passed on; the 2FA settings, the config folder (where the server key lives) and the
      // external agents' listener address (07.5: an IP on loopback or a private network, checked by the server) are.
      env: {
        // PATH and HOME, and on Windows what a child needs to run at all (SystemRoot, USERPROFILE, TEMP, ...: audit N3).
        ...childEnv(process.env),
        ...passthroughEnv(process.env),
        // ops.ts SERVER_ENV_PASSTHROUGH
        ...stack ? { ORCIE_PEER_PORT: String(stack.peerPort) } : {},
        ...env
      }
    });
    child.unref();
    closeSync3(fd);
    return child.pid ?? -1;
  },
  alive: (pid) => {
    try {
      process.kill(pid, 0);
    } catch {
      return false;
    }
    try {
      return !/^\d+ \(.*\) Z/.test(readFileSync16(`/proc/${pid}/stat`, "utf8"));
    } catch {
      return true;
    }
  },
  signal: (pid, sig) => {
    try {
      process.kill(pid, sig);
    } catch {
    }
  },
  os: process.platform,
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  serverMode: process.env["ORCIE_SERVER_MODE"] === "1",
  nodeVersion: process.version,
  // Lead #200: the single binary (#643, Node's single executable application, or Bun) checks no Node.js version: it carries its own.
  ownNode: typeof process.versions["bun"] === "string" || runningAsBinary(),
  bundled: runningAsBinary(),
  npmBin: join24(dirname10(process.execPath), "npm"),
  now: () => Date.now(),
  engineEnv: {
    platform: process.platform,
    ...process.platform === "darwin" ? { darwinMajor: Number(release().split(".")[0]) } : {},
    host: { cpus: cpus().length, memGiB: totalmem() / 1024 ** 3 },
    home: homedir3(),
    path: process.env["PATH"] ?? "",
    exists: existsSync17,
    ...process.platform === "linux" ? { osRelease: (() => {
      try {
        return readFileSync16("/etc/os-release", "utf8");
      } catch {
        return "";
      }
    })() } : {},
    ...process.platform === "win32" ? { ...process.env["ProgramFiles"] ? { programFiles: process.env["ProgramFiles"] } : {}, ...process.env["PATHEXT"] ? { pathext: process.env["PATHEXT"] } : {} } : {}
  },
  startDetached: (cmd2, args) => {
    try {
      spawn3(cmd2, [...args], { detached: true, windowsHide: true, stdio: "ignore" }).on("error", () => void 0).unref();
    } catch {
    }
  },
  // Request #7, D49: the owner's ChatGPT account, by device code (any browser). The code goes only to this terminal.
  // --browser: the callback flow, in a browser on this machine (for when OpenAI has turned sign-in by code off).
  signInOpenAI: async (browser) => {
    if (browser) {
      const l = await startChatGPTLogin({ credentials });
      console.log(`Sign in with your ChatGPT account in a browser on this computer (the link works for 10 minutes):
${l.url}`);
      const o = openUrlCommand(l.url);
      if (o) {
        try {
          spawn3(o.cmd, o.args, { stdio: "ignore", detached: true, windowsHide: true }).on("error", () => void 0).unref();
        } catch {
        }
      }
      console.log("Waiting for the sign-in to finish (Ctrl-C to stop)...");
      await l.done;
      return;
    }
    let result;
    const signIns = createDeviceSignIns({ credentials, onEvent: (k) => {
      if (k === "provider.signed_in") result = "done";
      else if (k === "provider.signin_expired") result = "expired";
      else if (k === "provider.signin_denied") result = "denied";
    } });
    const r = await signIns.start("cli");
    if (!r.ok) throw new Error(r.code === "device_code_unavailable" ? "OpenAI has turned sign-in by code off; run `orcie provider signin openai --browser` instead" : "OpenAI could not be reached; nothing was saved");
    console.log(`Sign in with your ChatGPT account, in any browser (a phone works too):
  1. Open ${r.value.verificationUrl}
  2. Enter this one-time code: ${r.value.userCode}  (it expires in 15 minutes)`);
    console.log("Waiting for the sign-in to finish (Ctrl-C to stop)...");
    while (result === void 0) {
      await new Promise((res) => setTimeout(res, 1e3));
      if (signIns.status(r.value.id, "cli") === "expired") result = "expired";
    }
    signIns.close();
    if (result !== "done") throw new Error(result === "expired" ? "the code expired; run the sign-in again" : "OpenAI did not complete the sign-in; nothing was saved");
  },
  // D103: the owner's Google account for Gemini, by pasting the code Google shows (the Gemini CLI's own manual flow).
  signInGemini: async () => {
    const signIns = createGeminiSignIns({ credentials });
    const { url: url3 } = signIns.start("cli");
    console.log(`Sign in with your Google account, in any browser (the link works for 10 minutes):
${url3}
Google then shows a code. Paste it here.`);
    const code = await askHidden("Code: ");
    const r = await signIns.complete("cli", code ?? "");
    if (!r.ok) throw new Error(r.code === "bad_code" ? "that is not a code from Google; run the sign-in again" : r.code === "no_project" ? "Google gave this account no Gemini project; nothing was saved" : "Google did not accept the code; nothing was saved");
  },
  // D112: the key is asked for with echo off, never taken from the command line (it would sit in the shell history and the process list).
  signInOpenRouter: async () => {
    const key = cleanOpenRouterKey(await askHidden("OpenRouter API key (starts with sk-or-v1-): ") ?? "");
    if (!key) throw new Error("that is not an OpenRouter key; nothing was saved");
    credentials.put("provider", "openrouter", key);
  },
  signInDeepSeek: async () => {
    const key = cleanDeepSeekKey(await askHidden("DeepSeek API key (starts with sk-): ") ?? "");
    if (!key) throw new Error("that is not a DeepSeek key; nothing was saved");
    credentials.put("provider", "deepseek", key);
  },
  signInClaude: (paste) => {
    const found = { env: process.env, nodeDir: dirname10(process.execPath), exists: (f) => {
      try {
        accessSync(f, fsConstants.X_OK);
        return true;
      } catch {
        return false;
      }
    } };
    const claudeBin = locateBin("claude", { ...found, ...process.env["ORCIE_CLAUDE_BIN"] ? { override: process.env["ORCIE_CLAUDE_BIN"] } : {} });
    const dockerBin = locateBin("docker", found);
    const st = readSettings(deps);
    const image = signInImage(st, imagesFor(deps.buildId).agent);
    const sp = claudeSignInPlan({ paste: !!paste, ...claudeBin ? { claudeBin } : {}, ...dockerBin ? { dockerBin } : {}, ...image ? { image } : {} });
    if (sp.notice) console.log(sp.notice);
    return createClaudeProvider({
      runtime,
      credentials,
      agentToken: () => void 0,
      askToken: () => askHidden(),
      ...sp.signInCmd ? { signInCmd: sp.signInCmd } : {},
      ...sp.skipRun ? { runSignIn: async () => "" } : {}
      // --paste, or no CLI and no image: straight to the paste prompt
    }).signIn();
  }
};
var [cmd, ...rest] = withoutStack(process.argv.slice(2));
var flag = (f) => rest.includes(f);
var portFlag = rest.find((a) => a.startsWith("--port="));
var portValue = portFlag ? Number(portFlag.slice(7)) : void 0;
if (portValue !== void 0 && !validPort(portValue)) {
  console.error("--port must be 1024 to 65535");
  process.exit(1);
}
var serverIo = () => ({
  platform: process.platform,
  arch: process.arch,
  uid: process.getuid?.(),
  interactive: process.stdin.isTTY === true,
  launcher: launcherFrom(process.env, root),
  root,
  path: unitPath(dirname10(process.execPath)),
  exists: (p) => existsSync17(p),
  stat: (p) => {
    try {
      const st = statSync9(p);
      return { uid: st.uid, mode: st.mode };
    } catch {
      return void 0;
    }
  },
  realpath: (p) => {
    try {
      return realpathSync5(p);
    } catch {
      return void 0;
    }
  },
  read: (p) => {
    try {
      return readFileSync16(p, "utf8");
    } catch {
      return void 0;
    }
  },
  write: (p, c, m) => {
    writeFileSync13(p, c, { mode: m });
    chmodSync8(p, m);
  },
  mkdir: (p, m) => {
    mkdirSync14(p, { recursive: true, mode: m });
  },
  remove: (p, rec) => rmSyncFs(p, { recursive: rec === true, force: true }),
  run: (c, a, o) => deps.run(c, a, o),
  log: (l) => console.log(l),
  ask: async (q) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      return await rl.question(`${q}: `);
    } finally {
      rl.close();
    }
  }
});
var serverFlags = () => {
  const n2 = rest.find((a) => a.startsWith("--name="));
  return { yes: flag("--yes"), purge: flag("--purge"), ...n2 ? { name: n2.slice(7) } : {}, ...portValue !== void 0 ? { port: portValue } : {} };
};
var readText = (p) => {
  try {
    return readFileSync16(p, "utf8");
  } catch {
    return void 0;
  }
};
var kind = installKind({ root, exists: existsSync17, read: readText, serverEnv: process.env["ORCIE_SERVER_ENV_FILE"] ?? "/etc/orcie/orcie.env" });
var version = currentVersion(readText, root);
var notice = () => updateNotice({
  kind,
  current: version,
  disabled: process.env["ORCIE_NO_UPDATE_CHECK"] === "1",
  cache: parseCache(readCacheText(dataDir)),
  now: Date.now,
  refresh: () => refreshInBackground(dataDir),
  log: (l) => console.log(l)
});
var withNotice = async (rc) => {
  const r = await rc;
  notice();
  return r;
};
var run = async () => {
  const refused = stackRefusal(stack, cmd, rest);
  if (refused) {
    console.error(refused);
    return 1;
  }
  switch (cmd) {
    case "update":
      return update({
        kind,
        root,
        platform: process.platform,
        current: version,
        latest: () => npmLatest(),
        install: npmInstall,
        running: async () => (await status(deps)).running,
        restart: () => new Promise((done) => {
          const l = launcherSpawn(launcherFrom(process.env, root, process.platform), ["restart"]);
          const p = spawn3(l.cmd, l.args, { stdio: "inherit" });
          p.on("error", () => done(1));
          p.on("exit", (c) => done(c ?? 1));
        }),
        // status() is running only when /api/health answers 200 and the server's pid is alive; three answers in a row.
        healthy: () => waitHealthy(async () => (await status(deps)).running, (ms) => new Promise((r) => setTimeout(r, ms))),
        brewUpgrade: () => new Promise((done) => {
          const brew = (deps.engineEnv ? findCommand(deps.engineEnv, "brew") : void 0) ?? "brew";
          const p = spawn3(brew, ["upgrade", "--cask", "orcie"], { stdio: "inherit" });
          p.on("error", () => {
            console.log("Homebrew was not found. Update with: brew upgrade --cask orcie");
            done(1);
          });
          p.on("exit", (c) => done(c ?? 1));
        }),
        writeCache: (c) => writeCache(dataDir, c),
        now: Date.now,
        log: (l) => console.log(l)
      }, { check: flag("--check") });
    case "setup": {
      if (flag("--help") || flag("-h") || rest[0] === "help") {
        console.log(SETUP_HELP);
        return 0;
      }
      const server = flag("--server") || rootMeansServer(process.platform, process.getuid?.());
      leaveStartFolder(server, homedir3());
      if (server) return serverSetup(serverIo(), serverFlags());
      return setup(deps, { ...flag("--fake") ? { fake: true } : flag("--docker") ? { fake: false } : {}, yes: flag("--yes"), ...portValue !== void 0 ? { port: portValue } : {} });
    }
    case "up": {
      const t = rest.find((a) => a.startsWith("--drain-timeout="));
      const secs2 = t ? Number(t.slice(16)) : void 0;
      if (secs2 !== void 0 && !(Number.isInteger(secs2) && secs2 >= 0 && secs2 <= 86400)) {
        console.error("--drain-timeout must be 0 to 86400 seconds");
        return 1;
      }
      return withNotice(up(deps, secs2 !== void 0 ? { drainTimeoutMs: secs2 * 1e3 } : {}));
    }
    case "wait":
      return waitCommand(deps, rest);
    case "down":
      return down(deps);
    case "status":
      return withNotice(printStatus(deps));
    case "restart": {
      const w = rest.find((a) => a.startsWith("--wait="));
      const secs2 = w ? Number(w.slice(7)) : void 0;
      if (secs2 !== void 0 && !(Number.isInteger(secs2) && secs2 >= 0 && secs2 <= 86400)) {
        console.error("--wait must be 0 to 86400 seconds");
        return 1;
      }
      return restart(deps, { now: flag("--now"), ...secs2 !== void 0 ? { waitMs: secs2 * 1e3 } : {} });
    }
    case "logs": {
      const i = rest.indexOf("-n");
      const n2 = i >= 0 ? Number(rest[i + 1]) : void 0;
      if (n2 !== void 0 && !(Number.isInteger(n2) && n2 > 0)) {
        console.error("-n needs a number of lines");
        return 1;
      }
      return logs(deps, { ...n2 !== void 0 ? { lines: n2 } : {}, follow: flag("-f") || flag("--follow") });
    }
    case "doctor":
      return flag("--vault-leaks") ? vaultLeaks(deps) : flag("--report") ? doctorReport(deps) : doctor(deps);
    case "watch": {
      {
        const no4 = serverStartRefusal(process.env);
        if (no4 !== void 0) {
          console.log(no4);
          return 1;
        }
      }
      let stop = false;
      for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => {
        stop = true;
      });
      return watch(deps, { stopped: () => stop, ownFile: runningAsBinary() ? process.execPath : join24(root, "packages/server/dist/cli/orcie.js") });
    }
    case "autostart": {
      const binDirs = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin", dirname10(process.execPath)];
      return autostart(deps, {
        platform: process.platform,
        home: homedir3(),
        uid: process.getuid?.(),
        user: userInfo().username,
        tty: process.stdin.isTTY === true,
        launcher: launcherFrom(process.env, root),
        path: [...new Set(binDirs)].join(":"),
        ...process.platform === "win32" ? { win: { sid: userSid(hostPlatform), node: process.execPath, root, tmp: tmpdir2() } } : {}
      }, rest);
    }
    case "recreate": {
      const name2 = rest.find((a) => !a.startsWith("-"));
      return recreate(deps, { ...name2 !== void 0 ? { agent: name2 } : {}, all: flag("--all"), now: flag("--now") });
    }
    case "provider":
      return providerCommand(deps, rest);
    case "public":
      return publicCommand(deps, rest);
    case "lan":
      return lanCommand(deps, rest);
    case "disconnect":
      return disconnect(deps);
    case "owner-password":
      return ownerPasswordCommand(deps, rest);
    case "images":
      return imagesCommand(deps, rest);
    case "browser-profile":
      return browserProfileCommand(deps, rest);
    case "disk-cleanup":
      return diskCleanupCommand(deps, rest);
    // #1538: the plugin author tools (plugin-store.md §4.1). They touch no Orcie data: only the author key and a plugin folder.
    case "plugin":
      return runPluginCli(rest, {
        // the launchers cd to the install folder first, and pass on where the command was typed
        home: homedir3(),
        cwd: process.env["ORCIE_START_DIR"] || process.cwd(),
        out: (l) => console.log(l),
        err: (l) => console.error(l),
        run: (c, a, cwd) => {
          const r = spawnSync(c, a, { cwd, stdio: "inherit" });
          return { status: r.error ? null : r.status };
        }
      });
    // ORCIE_SERVER_KEY given: there is no key file of ours to offer.
    case "reset": {
      const binDirs = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin", dirname10(process.execPath)];
      return reset(deps, {
        // The cloud release, signed with this Orcie's own key, as Disconnect does (C1). Only reads what is there: never makes a
        // database or a key.
        deregister: async () => {
          if (!existsSync17(join24(dataDir, "orcie.db")) || !existsSync17(join24(dataDir, "peer-key.pem"))) return "none";
          const store = openSqliteCloud(dataDir);
          try {
            const id = store.registration()?.instanceId ?? store.pendingDelete();
            if (!id) return "none";
            const me = loadPeerIdentity(dataDir);
            const profile = parseCloudProfile(process.env);
            const c = createCloudSignIn({
              store,
              root: profile?.root ?? pinnedCloudRoot(),
              instanceKey: createPrivateKey4(me.keyPem),
              instancePublic: me.publicKey,
              nowS: () => Math.floor(Date.now() / 1e3),
              nowMs: () => Date.now(),
              ...profile ? { base: profile.cloud, issuer: profile.cloud } : {}
            });
            const r = await c.deregister(id, { freeName: true });
            return r.result === "retry" ? { retry: r.reason } : r.result;
          } finally {
            store.close();
          }
        },
        autostartOff: async () => {
          if (process.platform !== "darwin" && process.platform !== "linux" || !existsSync17(join24(dataDir, "settings.json"))) return;
          await autostart(deps, {
            platform: process.platform,
            home: homedir3(),
            uid: process.getuid?.(),
            user: userInfo().username,
            tty: process.stdin.isTTY === true,
            launcher: launcherFrom(process.env, root),
            path: [...new Set(binDirs)].join(":")
          }, ["off"]);
        },
        // Only the VM setup made (profile "orcie"); a default profile or Docker Desktop is never touched.
        deleteVm: async () => {
          const colima = deps.engineEnv ? findCommand(deps.engineEnv, "colima") : void 0;
          if (!colima) return "none";
          const l = await deps.run(colima, ["list", "--json"]);
          if (!l.stdout.split("\n").some((x) => {
            try {
              return JSON.parse(x).name === COLIMA_PROFILE;
            } catch {
              return false;
            }
          })) return "none";
          return (await deps.run(colima, ["delete", COLIMA_PROFILE, "--force"])).code === 0 ? "deleted" : "failed";
        },
        ...process.env["ORCIE_SERVER_KEY"] ? {} : { keyPath: defaultKeyPath() }
      }, { yes: flag("--yes"), offline: flag("--offline") });
    }
    case "uninstall":
      if (flag("--server")) return serverUninstall(serverIo(), serverFlags());
      return uninstall(deps, process.env["ORCIE_SERVER_KEY"] ? {} : { keyPath: defaultKeyPath() });
    default:
      console.log("Usage: setup [--fake|--docker] [--yes] [--port=N] | up | browser-profile [on|off|status] | disk-cleanup [on|off|status] | down | restart [--now] [--wait=SECONDS] | status | logs [-n N] [-f] | doctor [--report] | recreate <agent>|--all [--now] | public on <name> [--port=N]|off|status|link | lan on [--port=N] [--wait]|off|status|link | owner-password reset | autostart on|off|status | watch | provider list|signin claude [--paste]|signin openai [--browser]|signin openrouter|signin deepseek|remove claude|openai|openrouter|deepseek | images [list|prune] | plugin keygen|pack|publish | uninstall | reset [--offline]");
      return cmd === void 0 || cmd === "help" ? 0 : 1;
  }
};
process.exit(await run());
//# sourceMappingURL=orcie.js.map
