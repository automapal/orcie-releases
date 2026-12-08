import type { SensitiveAction } from "../domain/sensitive.js";
/**
 * `device` is a label from the User-Agent (can be faked; shown, never decided on). `deviceId` is the acting session's id in
 * `GET /api/sessions` (for "Sign out" on that session). `roomId` comes with `room` when a room is named (names are not unique).
 * `room` and `person` are user-supplied names, already stripped of control and bidi characters and capped.
 */
export interface Notice {
    readonly id: number;
    readonly type: "access.unusual_device";
    readonly action: SensitiveAction;
    readonly room?: string;
    readonly roomId?: string;
    readonly person?: string; /** D99 `name_claimed`: the cloud name. */
    readonly name?: string;
    readonly device: string;
    readonly deviceId?: string;
    readonly createdAt: string;
}
export interface NoticeStore {
    add(n: Omit<Notice, "id" | "createdAt">, at: Date): Notice;
    /** Open ones, newest first (at most 200). */
    open(): Notice[];
    /** False when there is no such open notice. */
    dismiss(id: number): boolean;
    close(): void;
}
export declare function openSqliteNotices(dataDir: string, workspaceId: string): NoticeStore;
