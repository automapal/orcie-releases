import type { CloudSignIn } from "./cloud-client.js";
export declare const GIVE_UP_MS: number;
export declare const RETRY_MS = 3600000;
export type CertState = {
    state: "none" | "ordering" | "active" | "renewing" | "waiting" | "error";
    fingerprint?: string;
    notAfter?: string;
    retryAt?: string;
    error?: string;
};
export declare const spkiFingerprint: (certPem: string) => string;
/** The certificate on disk beside the server key, for `orcie status` (no server needed): its SPKI fingerprint and end date, or undefined. */
export declare function readInstanceCert(dir?: string): {
    fingerprint: string;
    notAfter: string;
} | undefined;
export declare function createCertOrderer(o: {
    dir: string;
    cloud: Pick<CloudSignIn, "orderCert" | "pollCert">;
    name: () => string | undefined;
    nameDomain: string;
    now?: () => number;
    pollMs?: number;
    sleep?: (ms: number) => Promise<void>;
}): {
    ensure: () => Promise<CertState>;
    forget: () => void;
    state: () => CertState;
};
