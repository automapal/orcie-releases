/** Models an agent may be switched to after hire (GET /api/models). Aliases the Claude CLI resolves to the current release. */
export const AGENT_MODELS = ["sonnet", "opus", "haiku"];
/** Web access wants this much memory; below it a change gets a warning. */
export const WEB_MEMORY_MB = 4096;
export const ORG_LIMITS = { team: 60, responsibilities: 1000 };
export const PROFILE_LIMITS = { role: 60, description: 200, instructions: 4000 };
export const AGENT_NAME_PATTERN = /^[A-Za-z0-9 _-]{1,40}$/;
export const ROOM_TITLE_MAX = 60;
