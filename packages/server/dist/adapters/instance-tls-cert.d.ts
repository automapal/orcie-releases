export declare const TLS_CERT_FILE = "instance-tls.crt";
export declare const defaultTlsDir: (env?: NodeJS.ProcessEnv) => string;
/** The source `openTunnel` takes: the certificate and key, or undefined when there is none, it doesn't match the key, or it isn't valid now. */
export declare function instanceCertSource(dir?: string, now?: () => Date): () => {
    cert: string;
    key: string;
} | undefined;
