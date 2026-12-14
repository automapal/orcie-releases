import { type KeyObject } from "node:crypto";
import { type CloudClaims, type Checked, type Purpose } from "../domain/cloud-signin.js";
import type { CloudStore } from "./sqlite-cloud.js";
export declare const CLOUD_URL = "https://orcie.automapal.com";
/** The relay's tunnel endpoint (C1): an instance with a claimed name keeps its tunnel open here. Pinned like CLOUD_URL; the
 *  relay serves it under its own ORCIE_RELAY_TUNNEL_HOST. */
export declare const RELAY_URL = "https://relay.orcie.automapal.com";
/** The cloud's root public key (raw Ed25519, base64url), pinned in each release and never fetched (D70). Changing the root
 *  means a new release; there is no override. The cloud gets the same value through ORCIE_CLOUD_ROOT_PUBLIC. */
export declare const CLOUD_ROOT_PUBLIC = "EZK7a6Alm5uyYTnx7QaXgef-U-WwC_27TSKfWjqaEbk";
export declare function pinnedCloudRoot(): KeyObject;
export interface CloudSignIn {
    /** This instance's id at the cloud, if registered. */
    instanceId(): string | undefined;
    /** Google is offered only while registered and holding a root-verified list with a live key. Never calls the cloud. */
    available(): boolean;
    /** Where to send the browser to sign in or link. */
    authorizeUrl(p: {
        purpose: Purpose;
        state: string;
        nonce: string;
        redirectUri: string;
    }): string;
    /** Trades the one-time code for the assertion and checks it. `cloud_unreachable` if the cloud can't be reached. */
    /** `idToken`: Google's own ID token when the cloud passed it along (D94); the caller checks it before trusting any of it. */
    exchange(p: {
        code: string;
        purpose: Purpose;
        nonce: string;
    }): Promise<Checked<CloudClaims & {
        idToken?: string;
    }>>;
    /** Fetches the key list: at most once in 5 minutes (the background job and an unknown kid share that window). */
    refreshKeys(): Promise<void>;
    /**
     * Registration, step 1: sends the instance's public key; returns where the owner approves (on the cloud, after Google) and a
     * `finish` that proves the key by signing the challenge and stores the instance id once the owner has approved.
     */
    register(name?: string): Promise<{
        ok: true;
        approveUrl: string;
        finish(): Promise<"registered" | "waiting" | "refused" | "cloud_unreachable">;
    } | {
        ok: false;
        reason: "cloud_unreachable" | "refused";
    }>;
    /** D94: the Connect screen's inline check. Unsigned; sends this instance's public key so its own name counts as free. */
    /** `anonymous`: asked without this instance's key, so its own name reads as taken (D99: whether the cloud knows the name at all). */
    nameAvailable(name: string, opts?: {
        anonymous?: boolean;
    }): Promise<NameAvailability | undefined>;
    /**
     * D94 (on D84's signed register): registers this instance under `name` with the owner's Google sign-in, carrying `nonce`, which
     * Google puts into the ID token. `finish` polls once; on `registered` it returns Google's ID token for the caller to check and
     * stores nothing: the caller binds the owner and stores the registration, or deletes it at the cloud.
     */
    connect(name: string, nonce: string): Promise<{
        ok: true;
        approveUrl: string;
        finish(): Promise<ConnectPoll>;
    } | {
        ok: false;
        reason: "cloud_unreachable" | "refused" | "rate_limited";
    }>;
    /** C1: claims a name; the owner approves it on the cloud's /approve. */
    claimName(name: string): Promise<{
        ok: true;
        requestId: string;
        approveUrl: string;
    } | {
        ok: false;
        code: NameClaimRefusal;
    }>;
    /** C1: how the claim went. `changed`: the instance had another name, so every session ends. */
    /**
     * Disconnect: tells the cloud to delete this instance (signed with its key, a fresh time and nonce). `deleted`, or `unknown` when
     * the cloud has no such instance (nothing left to delete); anything else is `retry`. Takes the id because the registration is
     * already cleared locally by then.
     */
    deregister(instanceId: string): Promise<{
        result: "deleted" | "unknown";
    } | {
        result: "retry";
        reason: DisconnectReason;
    }>;
    /** D97(a) slice 3: orders a certificate for the active name with this CSR (signed, a fresh time and nonce). */
    orderCert(name: string, csrPem: string): Promise<CertOrderAnswer>;
    /** D97(a) slice 3: how an order is going (signed GET). */
    pollCert(orderId: string): Promise<CertPollAnswer>;
    completeName(requestId: string): Promise<{
        kind: "waiting";
    } | {
        kind: "approved";
        name: string;
        changed: boolean;
    } | {
        kind: "refused";
        code: string;
    } | {
        kind: "cloud_unreachable";
    }>;
}
export type CertOrderAnswer = {
    kind: "accepted";
    orderId: string;
} | {
    kind: "busy";
} | {
    kind: "rate_limited";
    retryAfterS: number;
} | {
    kind: "refused";
    code: string;
} | {
    kind: "cloud_unreachable";
};
export type CertPollAnswer = {
    kind: "pending";
} | {
    kind: "done";
    chainPem: string;
} | {
    kind: "failed";
    code: "acme_failed" | "acme_timeout";
} | {
    kind: "unknown";
} | {
    kind: "cloud_unreachable";
};
export type DisconnectReason = "cloud_unreachable" | "request_expired" | "cloud_not_updated" | "cloud_refused";
export type ConnectPoll = {
    kind: "waiting";
} | {
    kind: "registered";
    instanceId: string;
    name: string;
    idToken: string;
} | {
    kind: "refused" | "name_taken" | "expired" | "cloud_unreachable";
};
export type NameAvailability = {
    available: true;
} | {
    available: false;
    reason: "taken" | "held" | "reserved" | "invalid";
};
export type NameClaimRefusal = "name_invalid" | "name_reserved" | "name_taken" | "name_held" | "not_registered" | "cloud_unreachable" | "refused";
/** What the instance key signs is labelled, so a signature for one purpose is never valid for another (QA on C0). */
export declare const SIGN_REGISTER = "orcie-c0-register\n";
export declare const SIGN_EXCHANGE = "orcie-c0-exchange\n";
export declare const SIGN_CLAIM = "orcie-c1-claim\n";
export declare const SIGN_DELETE = "orcie-c1-delete\n";
export declare const SIGN_CERT = "orcie-c1-cert\n";
export declare const SIGN_CERT_GET = "orcie-c1-cert-get\n";
export declare const SIGN_D84_REGISTER = "orcie-d84-register\n";
export declare function createCloudSignIn(o: {
    store: CloudStore;
    /** The cloud's root key, pinned in the release (never fetched). */
    root: KeyObject;
    /** The instance's own Ed25519 private key (the C2 peer identity key). */
    instanceKey: KeyObject;
    /** Its public key, raw 32 bytes. */
    instancePublic: Buffer;
    nowS(): number;
    nowMs(): number;
    fetch?: typeof fetch;
    /** Only for tests: a fake cloud. */
    base?: string;
    onKeyListRefused?(reason: string): void;
}): CloudSignIn;
