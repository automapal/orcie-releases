import type { UsageStore } from "../domain/usage.js";
/** D120: usage_by_person, counts only (no text, no conversation id), per provider and model so each row keeps its own price
 * (lead on d43bb5eb). `est_turns` counts the turns whose tokens are estimates;
 * usage_names keeps a person's last-seen name so a removed person keeps their rows under it. */
export declare function openSqliteUsage(dataDir: string, workspaceId: string): UsageStore & {
    close(): void;
};
