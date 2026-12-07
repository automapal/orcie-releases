import { type EngineIo } from "./engine.js";
/**
 * The sha256 of packages/browser/apparmor/orcie-browser as shipped (QA): a profile file that differs is refused, never loaded as
 * root. The install folder belongs to the user, so without this anything that can write there would get its own profile loaded.
 * A unit test keeps this equal to the file: changing the profile means changing this line, in review.
 */
export declare const BROWSER_PROFILE_SHA256 = "7f2e9f0112136a8d6f6496a3e466829bba5cc7d54c88b2160f104ebef9f05dee";
export declare const BROWSER_PROFILE_FILE = "packages/browser/apparmor/orcie-browser";
/** The fixed comment on Orcie's gateway rule: how a rerun finds its own rule (and only that one) to replace. */
export declare const GATEWAY_COMMENT = "orcie-host-gateway";
/** Where the last result is kept, for `orcie status` and doctor. */
export declare const vmStateFile: (dataDir: string) => string;
export interface VmHardening {
    /** False when the engine isn't Orcie's own Colima profile. */
    readonly own: boolean;
    /** A Colima VM Orcie didn't create (`default` or another profile): only the browser profile goes in, after the owner's yes. */
    readonly shared?: string;
    /** For a shared VM: the owner's saved answer for that VM (undefined: not asked yet). */
    readonly consent?: boolean;
    readonly profile?: "loaded" | "refused" | "failed" | "missing";
    readonly gateway?: "on" | "failed";
}
/**
 * The gateway rule, as one root shell script run in the VM: find the host-gateway address there (never from a setting), delete
 * every earlier rule with Orcie's comment, add one DROP for exactly that address (/32; the VM's resolver sits beside it), and the
 * IPv6 one when the VM has a global IPv6 address. DOCKER-USER, with no interface match: in Orcie's own VM every container is
 * Orcie's. Prints the number of IPv4 rules with the comment, which must be 1.
 */
export declare const GATEWAY_SCRIPT: string;
/** The profile load, as one root shell script: the verified file arrives base64 in the argument (run has no stdin). */
export declare const profileScript: (b64: string) => string;
/** The command a person runs by hand on an engine Orcie didn't create (doctor and setup print it). */
export declare const manualProfileCommand: (root: string, colimaProfile?: string) => string;
export type CurrentVm = {
    readonly kind: "own";
    readonly colima: string;
    readonly profile: string;
} | {
    readonly kind: "shared";
    readonly colima: string;
    readonly profile: string;
} | {
    readonly kind: "other";
};
/** Which VM Docker points at now: Orcie's own Colima profile, another Colima profile (`colima` is `default`), or anything else. */
export declare function currentVm(io: EngineIo): Promise<CurrentVm>;
/** Is Docker, as Orcie uses it now, Orcie's own Colima profile? Its context is `colima-orcie`. */
export declare function ownVm(io: EngineIo): Promise<string | undefined>;
/** QA: the owner's yes for a shared VM is saved per Colima profile; another VM is asked again. */
export declare const consentFile: (dataDir: string) => string;
export declare function readConsent(dataDir: string): Record<string, boolean>;
export declare function writeConsent(dataDir: string, profile: string, allowed: boolean): void;
export declare const consentQuestion: (profile: string) => string;
/** Removes Orcie's profile from a shared VM (uninstall, with a yes on record). Only that name; nothing else in the VM. */
export declare const UNLOAD_SCRIPT = "set -e\nif [ -f /etc/apparmor.d/orcie-browser ]; then apparmor_parser -R /etc/apparmor.d/orcie-browser || true; rm -f /etc/apparmor.d/orcie-browser; fi";
export declare function unloadShared(io: EngineIo, dataDir: string): Promise<"unloaded" | "skipped" | "failed">;
/**
 * Orcie's own VM: load the profile and set the gateway rule. A shared Colima VM: load the profile only, and only with the owner's
 * yes for that VM (asked when `ask` and a person or --yes can answer; no answer is saved without one). Never throws, never stops `up`.
 */
export declare function hardenVm(io: EngineIo, root: string, dataDir: string, o?: {
    ask?: boolean;
}): Promise<VmHardening>;
export declare function readVmHardening(dataDir: string): VmHardening | undefined;
