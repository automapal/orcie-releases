import type { Exec } from "./docker-runtime.js";
export type DiskKind = "data" | "browser";
export declare const DISK_DEFAULT_GB: Readonly<Record<DiskKind, number>>;
export declare const DISK_MAX_GB = 2000;
/** Where the volume is mounted in the container of each kind. */
export declare const DISK_MOUNT: Readonly<Record<DiskKind, string>>;
export interface DiskEvent {
    readonly kind: "disk.attach" | "disk.resize" | "disk.migrate";
    readonly agentId: string;
}
export interface DiskSpec {
    readonly agentId: string;
    readonly kind: DiskKind;
    /** `<dataDir>/disks`: holds the image files, and nothing else. */
    readonly dir: string;
    readonly gb: number;
    /** uid:gid the container runs as; the filesystem's root folder belongs to it. */
    readonly user: string;
    /** The local image the helpers run from, resolved to its id (sha256:...) here, so it is never pulled. */
    readonly image: string;
    /** The folder this storage lived in before the limit: copied in once, read-only, when the disk is first made. */
    readonly migrateFrom?: string;
}
export interface Disks {
    /** Makes, checks and attaches the disk; returns the volume to mount. Grows it when `gb` is larger than its size. */
    ensure(spec: DiskSpec): Promise<string>;
    /** Removes the volume and detaches the loop device; the image file stays (a lay-off archive is made from it first). */
    release(agentId: string, kind: DiskKind, dir: string, image: string): Promise<void>;
    /** Packs the disk's files into `outFile` (a .tar.gz in `outDir`), in an unprivileged container with the volume read-only. */
    archive(agentId: string, kind: DiskKind, outDir: string, fileName: string, user: string, image: string): Promise<void>;
    /**
     * Shrinks the disk to `spec.gb` offline: nothing may have its volume mounted (the caller stops the container first). Checks
     * the filesystem (`e2fsck -f`), shrinks it (`resize2fs`), detaches it and shortens the image file; the next `ensure`
     * attaches it again. Throws DiskTooSmall when what is in use doesn't fit; on any failure the image keeps its size.
     */
    shrink(spec: DiskSpec): Promise<void>;
    /** The volume name for this agent's disk of this kind. */
    volume(agentId: string, kind: DiskKind): string;
    /** The image file's path. */
    file(agentId: string, kind: DiskKind, dir: string): string;
}
/** A shrink refused because the files in use don't fit in the new size. */
export declare class DiskTooSmall extends Error {
}
export declare function createDisks(opts: {
    exec: Exec;
    workspaceId: string;
    containerName: (agentId: string) => string;
    label: string;
    onEvent?: (e: DiskEvent) => void;
    /** Whether the id is an agent in the database (laid off included). Lead: checked with the format before anything runs. */
    known?: (agentId: string) => boolean;
}): Disks;
