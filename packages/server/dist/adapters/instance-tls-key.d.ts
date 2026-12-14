import { type KeyObject } from "node:crypto";
export declare const TLS_KEY_FILE = "instance-tls.key";
/** Where the key lives: the folder of server.key (D117 keeps that outside the data folder). */
export declare const defaultTlsKeyPath: (env?: NodeJS.ProcessEnv) => string;
/** The key in `instance-tls.key` beside the server key, made if there is none. Refused when the path is inside the data or repository folder. A file that isn't a P-256 key, or that others can read, is refused
 *  (or tightened to 600 when it is only the mode that is off) instead of being replaced: an overwritten key would orphan the certificate. */
export declare function ensureInstanceTlsKey(opts: {
    dataDir: string;
    repoDir?: string;
    path?: string;
}): {
    key: KeyObject;
    pem: string;
    created: boolean;
};
