import { type KeyObject } from "node:crypto";
export interface LocalCloud {
    /** The cloud's origin, http://127.0.0.1:<port>. */
    readonly base: string;
    /** The cloud's root public key (Ed25519), in place of the pinned CLOUD_ROOT_PUBLIC. */
    readonly root: KeyObject;
    /** The relay's origin, http://127.0.0.1:<port>. */
    readonly relay: string;
    /** Where the test Google serves its key list, http://127.0.0.1:<port>/<path>. */
    readonly googleCerts: string;
}
/** ORCIE_TEST_LOCAL_CLOUD: JSON `{ cloud, root, relay, googleCerts }`, every URL on 127.0.0.1. Undefined when unset; throws when
 *  set without test login, or when anything in it is off. */
export declare function parseLocalCloud(raw: string | undefined, testLogin: boolean): LocalCloud | undefined;
/** A fetch for the Google key list that reads the test Google's list in place of Google's; nothing else is fetched through it. */
export declare function localCloudCerts(lc: LocalCloud): typeof fetch;
