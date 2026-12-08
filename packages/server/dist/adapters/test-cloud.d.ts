import { type KeyObject } from "node:crypto";
import { type Purpose } from "../domain/cloud-signin.js";
import type { GoogleKeys } from "./google-keys.js";
export declare function jws(typ: string, payload: unknown, key: KeyObject, kid?: string, extraHeader?: Record<string, unknown>): string;
export declare function createTestCloud(nowS: () => number): {
    rootPublic: KeyObject;
    rootX: string;
    addKey: (kid?: string) => string;
    dropKey: (kid: string) => boolean;
    firstKid: string;
    /** A root-signed list of the current keys, each valid `lifeS` (default 7 days); a new version each call unless given (`version` is added to KEY_LIST_MIN_VERSION, so 1 is the first acceptable one). */
    keyList(o?: {
        lifeS?: number;
        version?: number;
        keys?: Array<{
            kid: string;
            x: string;
            exp?: number;
        }>;
    }): {
        version: number;
        token: string;
    };
    /** An assertion for this instance, as the cloud's code exchange returns it. `over` replaces any claim. */
    assertion(p: {
        instanceId: string;
        purpose: Purpose;
        nonce: string;
        sub: string;
        email: string;
        name?: string;
        kid?: string;
        over?: Record<string, unknown>;
        header?: Record<string, unknown>;
    }): string;
    /** D101: a name statement, as `GET /api/v1/names/{name}/statement` returns it. `over` replaces any claim. */
    statement(p: {
        name: string;
        instanceId: string;
        publicKey: string;
        kid?: string;
        typ?: string;
        over?: Record<string, unknown>;
    }): string;
};
export type TestCloud = ReturnType<typeof createTestCloud>;
/**
 * ORCIE_TEST_LOGIN=1 only: the whole cloud in process, behind the real client (cloud-client.ts) through a fetch stand-in, so
 * the routes run every check with no cloud. Registering is the test route's (it writes the registration the owner's approval at
 * the cloud would give); `authorize` stands in for the user at Google: it makes the one-time code the callback trades for the
 * assertion.
 */
/** What a test keeps across restarts of the server (the cloud would): registered keys and names, by instance id. */
export type InProcessCloudKeep = {
    instances: Map<string, string>;
    names: Map<string, {
        name: string;
        revoked: boolean;
    }>; /** name-check answers this much later (tests that need a tunnel open first) */
    nameCheckDelayMs?: number;
};
export declare const newInProcessCloudKeep: () => InProcessCloudKeep;
export declare function createInProcessCloud(nowS: () => number, keep?: InProcessCloudKeep): {
    cloud: {
        rootPublic: KeyObject;
        rootX: string;
        addKey: (kid?: string) => string;
        dropKey: (kid: string) => boolean;
        firstKid: string;
        /** A root-signed list of the current keys, each valid `lifeS` (default 7 days); a new version each call unless given (`version` is added to KEY_LIST_MIN_VERSION, so 1 is the first acceptable one). */
        keyList(o?: {
            lifeS?: number;
            version?: number;
            keys?: Array<{
                kid: string;
                x: string;
                exp?: number;
            }>;
        }): {
            version: number;
            token: string;
        };
        /** An assertion for this instance, as the cloud's code exchange returns it. `over` replaces any claim. */
        assertion(p: {
            instanceId: string;
            purpose: Purpose;
            nonce: string;
            sub: string;
            email: string;
            name?: string;
            kid?: string;
            over?: Record<string, unknown>;
            header?: Record<string, unknown>;
        }): string;
        /** D101: a name statement, as `GET /api/v1/names/{name}/statement` returns it. `over` replaces any claim. */
        statement(p: {
            name: string;
            instanceId: string;
            publicKey: string;
            kid?: string;
            typ?: string;
            over?: Record<string, unknown>;
        }): string;
    };
    base: string;
    fetch: typeof fetch;
    names: {
        /** Claims wait (202) while set, as if the owner hadn't approved yet. */
        hold(on: boolean): void;
        /** The cloud answers 503 to a signed delete (the instance and name stay), until turned off. */
        failDelete(on: boolean): void;
        /** The cloud has no delete route yet: a plain 404, as the VM answers before the cloud part is deployed. */
        oldCloud(on: boolean): void;
        /** What the relay's lookup gets. */
        lookup(name: string): {
            instanceId: string;
            publicKey: string;
            revoked: boolean;
        } | undefined;
        /** Whether the cloud still holds this instance's registration (a delete it took removes it). */
        registered(instanceId: string): boolean;
        revoke(name: string): void;
        /** Another instance already holds `name`, so a claim for it is refused as taken. */
        take(name: string): void;
        /**
         * D94: the owner's Google sign-in for the Connect in flight: the cloud registers it at once and holds Google's ID token
         * (with the instance's nonce unless `over` replaces a claim). `taken`: the name went to someone else first.
         */
        approveConnect(p: {
            sub: string;
            email: string;
            verified?: boolean;
            over?: Record<string, unknown>;
            taken?: boolean;
        }): boolean;
        /** The body of the last register request (what the instance sent the cloud). */
        lastRegister(): Record<string, unknown> | undefined;
    };
    googleKeys: GoogleKeys;
    /** `google`: also hand over Google's own ID token for that Google sub (D94), with the flow's nonce unless `over` replaces it. */
    authorize(p: Parameters<TestCloud["assertion"]>[0], google?: {
        sub: string;
        over?: Record<string, unknown>;
    }): string;
};
