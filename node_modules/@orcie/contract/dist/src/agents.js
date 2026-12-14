/** Sizes the owner can pick for an agent's /data disk (PUT /api/agents/:id/resources `diskGb`). */
export const DISK_SIZES_GB = [10, 20, 40];
/** A shrink must leave this much free beyond what is in use. */
export const DISK_HEADROOM_GB = 1;
/** Claude's models (aliases the Claude CLI resolves to the current release). Per provider: PROVIDERS in providers.ts. */
export const AGENT_MODELS = ["sonnet", "opus", "haiku"];
/** Web access wants this much memory; below it a change gets a warning. */
export const WEB_MEMORY_MB = 4096;
export const ORG_LIMITS = { team: 60, responsibilities: 1000 };
export const PROFILE_LIMITS = { role: 60, description: 200, instructions: 4000, skills: 300, startingMemory: 4000 };
/**
 * D114: why a host agent's folder is refused. The folder is absolute or starts with `~/` (expanded on the server to the
 * owner's home); it must exist, be inside the home folder, not be the home folder itself, and not be in Orcie's data folder.
 */
export const HOST_FOLDER_CODES = ["folder_not_absolute", "folder_missing", "folder_outside_home", "folder_is_home", "folder_in_data", "folder_unsafe"];
export const AGENT_NAME_PATTERN = /^[A-Za-z0-9 _-]{1,40}$/;
export const ROOM_TITLE_MAX = 60;
export const HIRE_PLAN_LIMITS = {
    name: 40, role: PROFILE_LIMITS.role, purpose: ORG_LIMITS.responsibilities, team: ORG_LIMITS.team, reportsTo: 40,
    providerId: 40, model: 80, skills: PROFILE_LIMITS.skills, startingMemory: PROFILE_LIMITS.startingMemory, notes: 1000,
};
export const HIRE_PLAN_SIZES = ["small", "standard", "large"];
