/** Longest value of each profile field, in characters. Longer is refused with 400, nothing saved. */
export const PROFILE_LIMITS = { role: 60, description: 200, instructions: 4000 };
export const AGENT_NAME_PATTERN = /^[A-Za-z0-9 _-]{1,40}$/;
export const ROOM_TITLE_MAX = 60;
