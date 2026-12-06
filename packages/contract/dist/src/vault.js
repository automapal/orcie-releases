/** The user name git sends with a code-host token when the owner gives none (GitHub accepts any; this is its documented one). */
export const CODE_HOST_DEFAULT_ACCOUNT = "x-access-token";
/** A code host's name: lower-case DNS labels, at least one dot (the proto's pattern). */
export const CODE_HOST_PATTERN = /^[a-z0-9]([a-z0-9-]{0,62}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,62}[a-z0-9])?)+$/;
/**
 * D66: GitHub refuses account passwords for git over https; a code_host entry for github.com must hold a token: a fine-grained
 * one (github_pat_) as the Passwords page asks, or a classic one (ghp_). Other hosts are not checked.
 */
export const GITHUB_TOKEN_PATTERN = /^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/;
/**
 * D73: a token that may go to an agent with sudo (which can read it as root) must be limited to chosen repositories: a GitHub
 * fine-grained token (github_pat_). A classic (ghp_) or OAuth (gho_) token reaches every repository of the account, and other
 * hosts' token types can't be told apart here, so both are refused (`token_scope`), failing closed.
 */
export const GITHUB_FINE_GRAINED_PATTERN = /^github_pat_[A-Za-z0-9_]{20,}$/;
export const codeHostSudoScopeOk = (host, secret) => host === "github.com" && GITHUB_FINE_GRAINED_PATTERN.test(secret);
export const codeHostSecretOk = (host, secret) => host !== "github.com" || GITHUB_TOKEN_PATTERN.test(secret);
export const isCodeHost = (v) => typeof v === "string" && v.length <= 253 && CODE_HOST_PATTERN.test(v);
/** An agent name prefix in a code-host grant or exclusion: 1 to 64 characters, no control characters. */
export const isAgentPrefix = (v) => typeof v === "string" && v.trim().length > 0 && v.length <= 64 && !/[\0-\x1f\x7f]/.test(v);
/** Secrets shorter than this are kept for the owner but never granted (D37). */
export const VAULT_MIN_GRANTABLE = 8;
/** The longest secret the vault stores (ported from the old vault's limit). Redaction holds back at most this minus one. */
export const VAULT_SECRET_MAX = 2000;
/** The two agent tool names. */
export const VAULT_TOOLS = ["vault_list", "vault_get"];
