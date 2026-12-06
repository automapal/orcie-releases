import type { Duplex } from "node:stream";
export declare function openPeerRelay(relay: {
    readonly url: string;
    readonly ca?: string | Buffer;
}, name: string, auth: string): Promise<Duplex | undefined>;
