import type { DeviceSignIns } from "../chatgpt-login.js";
import { type ScriptedReply } from "../fake-provider.js";
import { type IdentityProvider } from "../google-idp.js";
import { type HostTunnelDeps } from "../host-tunnel.js";
import { type HostResources } from "../../domain/resources.js";
import { type CloudSignIn } from "../cloud-client.js";
import { type InProcessCloudKeep } from "../test-cloud.js";
import { type PeerLink } from "../peer-link.js";
import { type RoomLink } from "../../domain/room-link.js";
import { type GoogleKeys } from "../google-keys.js";
import { type LocalCloud } from "../local-cloud.js";
import { type HireCaps } from "../../domain/hiring.js";
import { createRouter } from "../../domain/conversation-router.js";
import type { AgentContainers } from "../../domain/agent-containers.js";
import type { VmEngine } from "../colima-vm.js";
import type { AiProvider, Clock, CredentialStore, PairingStore, ProviderRegistry, Store } from "../../ports.js";
/** One provider's web sign-in (P1): save a key (checked with the provider first), delete it, and the stored kind. */
export interface ProviderKeys {
    /** D49: the device-code sign-ins (OpenAI, ChatGPT account), made once by the server with its audit. */
    deviceSignIns?(onEvent: (kind: "provider.signin_started" | "provider.signed_in" | "provider.signin_expired" | "provider.signin_denied") => void): DeviceSignIns;
    /** Deletes the stored credential; whether there was one. */
    remove(): boolean;
    kind(): "chatgpt" | "google" | undefined;
    /** D103: the paste-a-code sign-in (Gemini). */
    codeSignIns?(): {
        start(sessionKey: string): {
            url: string;
        };
        complete(sessionKey: string, code: string): Promise<{
            ok: true;
        } | {
            ok: false;
            code: string;
        }>;
        cancel(sessionKey: string): boolean;
    };
    /** D59: stores a pasted token that already passed the provider's check (Claude). Absent: PUT is refused. */
    paste?(token: string): void;
    /** D59: the provider's own check of a pasted token; the cleaned token, or undefined. Required with `paste`. */
    check?(raw: string): string | undefined;
    /** What to tell the owner when `check` refuses (default: Claude's token hint). */
    hint?: string;
}
export interface ServerOptions {
    readonly port: number;
    readonly host?: string;
    readonly dataDir: string;
    /** D97(a): where the instance's TLS key and certificate are (default: beside the server key). Tests set it. */
    readonly instanceTlsDir?: string;
    /** D97(a) slice 3: this instance orders its own certificate from the cloud and renews it. Off by default; ORCIE_INSTANCE_CERTS=1 turns it on. */
    readonly instanceCerts?: boolean;
    /** Workspace every stored key carries (D20); one workspace in v1. */
    readonly workspaceId?: string;
    /** When set, each agent runs in its own container and turns go through it; otherwise agents are only what `providers` makes of them. */
    readonly containers?: AgentContainers;
    /** Created at start when no agent runs on its provider yet, so a fresh setup has someone to talk to. */
    readonly defaultAgent?: {
        name: string;
        providerId: string;
        model: string;
    };
    readonly webDir?: string;
    /** Test-only fake sign-in as the owner. Refused in public mode and from non-local requests. */
    readonly testLogin?: boolean;
    /** The machine's size, for refusing a per-agent request the host cannot give. Defaults to this machine. */
    readonly hostResources?: HostResources;
    /** Creates the HR agent on this provider if it does not exist. The provider must be registered. */
    readonly hrProviderId?: string;
    /** The HR agent's model; defaults to the provider id (right for the fake provider only). */
    readonly hrModel?: string;
    /** Spec 02.3 hiring caps; defaults 40 agents in total and 10 hires an hour. */
    readonly hireCaps?: HireCaps;
    /** Session limits in milliseconds. Defaults: 14 days idle, 30 days after sign-in. */
    readonly sessionIdleMs?: number;
    readonly sessionMaxMs?: number;
    readonly publicMode?: boolean;
    /**
     * L2.5 public mode: the one DNS name the public listener answers to (for example app.automapal.com). With it, a second listener
     * opens on `publicPort` (loopback only; a tunnel such as cloudflared points there and nowhere else). Which listener a request came
     * in on decides how it is treated, never its peer address or headers: everything that arrives through a tunnel is from loopback.
     */
    readonly publicHost?: string;
    readonly publicPort?: number;
    /**
     * C1: the relay this instance's tunnel goes to once the cloud confirms its name (`{name}.user.orcie.automapal.com`). Without it,
     * a name can be claimed but no tunnel opens. Off with a fixed ORCIE_PUBLIC_HOST (L2.5).
     */
    readonly relay?: {
        readonly url: string;
        readonly tunnelHost?: string;
        readonly ca?: string | Buffer;
    };
    /** Owner 2FA is required even before enrolling (ORCIE_REQUIRE_2FA=1); public mode always requires it (spec 04 section 2). */
    readonly require2fa?: boolean;
    /** D109 option B (owner): a member who signs in with only a password needs no second factor, so this is off. D115 co-owners will turn it on for them. */
    readonly passwordSecondFactor?: boolean;
    /** Where the server key file is (default: the platform's config folder); `serverKey` (base64) replaces the file. */
    readonly serverKeyPath?: string;
    /** Tests only: how long the owner's post in a mirror waits for the host's answer (D105; default 10 s), read at each post. */
    readonly roomPostTimeoutMs?: () => number;
    readonly serverKey?: string;
    /** The repository folder, which the key file must stay out of. */
    readonly repoDir?: string;
    /** A header set by a trusted tunnel that carries the client address; read only when given (spec 04 section 2). */
    /** The relay's client-address header, read only on the public listener (default CF-Connecting-IP); ignored on the local one. */
    readonly clientAddressHeader?: string;
    /** Optional pre-seed (ORCIE_OWNER_EMAIL): the first Google sign-in with this verified email binds to the owner (L2.2). */
    readonly ownerEmail?: string;
    /** Where the Google sign-in client is kept (default: the file store in the data folder). */
    readonly credentials?: CredentialStore;
    /** Google's endpoints; tests inject one. With testLogin the fake issuer is used instead, and only then. */
    readonly googleIdp?: IdentityProvider;
    /** D94: Google's ID-token keys (tests and ORCIE_TEST_LOGIN=1 pass the in-process cloud's). Default: fetched from Google. */
    readonly googleKeys?: GoogleKeys;
    /** Tests: the in-process cloud's instances and names, kept by the caller so they survive a restart of this server. */
    readonly testCloudKeep?: InProcessCloudKeep;
    /** C0 (D40): sign-in through the Automapal cloud. Off until the release pins the cloud's root key; test login runs it in process. */
    readonly cloudSignIn?: CloudSignIn;
    /**
     * D101 gate e2e only (ORCIE_TEST_LOCAL_CLOUD, test login only): a real `packages/cloud` and relay run by the test on loopback, in
     * place of the in-process stand-in, so two instances share one cloud. `root` is that cloud's root key, `googleCerts` the test
     * Google's key list. start-up refuses it without test login.
     */
    readonly localCloud?: LocalCloud;
    /** D75/D79: Orcie's own Colima profile, read and resized by GET/PUT /api/system/vm. Unset: no VM screen (features.vm off). */
    readonly vm?: VmEngine;
    /** Providers by id. Defaults to the fake provider only. */
    readonly providers?: ProviderRegistry;
    /** Tests only (with testLogin): replies the built-in fake provider gives first, set before start-up's retries run (G4). */
    readonly fakeScript?: readonly ScriptedReply[];
    /** C3/C4: which conversations run restricted turns (see the router's `restricted`). Unset until the peer DM store sets it; tests set it. */
    readonly restricted?: NonNullable<Parameters<typeof createRouter>[0]["restricted"]>;
    /** Tests only (with testLogin): the fake provider's first turn waits for POST /api/test/release, a start-up retry included (G4). */
    readonly fakeBlockFirstTurn?: boolean;
    /** Only with testLogin and the default registry: providers added next to the fake one (e2e of the ChatGPT sign-in, D49). */
    readonly testProviders?: readonly AiProvider[];
    /**
     * Providers the owner signs in to from the web (P1: POST /api/providers/:id/chatgpt, DELETE /api/providers/:id): OpenAI,
     * with a ChatGPT account. A registered provider missing here signs in another way (Claude: `orcie setup`): sign_in_not_here.
     */
    readonly providerKeys?: Readonly<Record<string, ProviderKeys>>;
    /**
     * Providers this install has no agent image for (set up before they existed, or the image failed to build): GET /api/providers
     * lists them as `setup: "missing"`, so Settings says how to add them instead of leaving them out.
     */
    readonly notSetUp?: readonly string[];
    /** D114: the host agents' tmux sessions (main.ts, on a Mac with tmux). Turning the switch off stops each of them. */
    readonly hostSessions?: import("../../domain/host-agents.js").HostSessions;
    /** D114: host agents on this Mac (main.ts sets it where tmux and Claude Code are found); builds the sessions, provider and tunnel. */
    readonly hostAgents?: import("../host-wiring.js").HostAgentsConfig;
    /** D114: the host agents' model tunnel (at HOST_TUNNEL_PREFIX on loopback); unset, the prefix is 404. */
    readonly hostTunnel?: HostTunnelDeps;
    /** D114: the owner's home folder for the host-agent folder rule (default: this process's home). Tests set it. */
    readonly hostHome?: string;
    /** D117: a team server runs as a service user with no owner desktop, so host agents are unavailable (409 `host_agents_unavailable`; the Settings switch is hidden). */
    readonly serverMode?: boolean;
    readonly clock?: Clock;
    /** Peer listener for direct pairing (C2, D44): same address rules as the external listener; absent means none opens. */
    readonly peer?: {
        readonly host: string;
        readonly port: number;
    };
    /** D98: the Orcie-to-Orcie invite record (orcie-backend-dev). Absent: GET answers 501 and the other invite routes 503, both `invites_unavailable`. */
    readonly pairing?: PairingStore;
    /** Tests only (ORCIE_TEST_PAIRING_POLL_MS, test login): how often the mailbox is polled, in ms. Default 5000. */
    readonly pairingPollMs?: number;
    /** The name this instance shows to paired instances. Defaults to "Orcie". */
    readonly instanceName?: string;
    /** Background dialing and pings for peer links (default on). */
    readonly peerTimers?: boolean;
    /** External agents' listener (spec 07.5): loopback or a private-network address only; absent means none runs. */
    readonly external?: {
        readonly host: string;
        readonly port: number;
    };
    /** Whether agents may have a browser (B2). Defaults to BROWSER_AVAILABLE in browser-flag.ts (on); tests pass it to turn it off or on. */
    readonly browserAvailable?: boolean;
    /** D62: at most this many browser sidecars at once (default 10; free memory may allow fewer). */
    readonly browserMax?: number;
    /** D62: a sidecar idle this long is removed (default 10 minutes; `ORCIE_BROWSER_IDLE_MIN`). */
    readonly browserIdleMs?: number;
    /** D62: how long a turn waits for a starting sidecar's `state` answer before going on without it (default 20 s). */
    readonly browserReadyMs?: number;
}
export interface RunningServer {
    readonly url: string;
    /** The public listener's loopback address (L2.5), when public mode is on: where the tunnel points. */
    readonly publicListenUrl?: string | undefined;
    /** Test login only: the in-process cloud's C1 names (hold claims, look a name up as the relay does, revoke). */
    /** Test login only: drive the peer link directly. */
    /** Tests only: share a room with a pairing as the owner's route will, read what a pairing has in a room, reach the room link and set the guest side. */
    readonly roomsForTest?: {
        share(roomId: string, peerId: string, ttlMs?: number): void;
        shareExpiry(roomId: string, peerId: string): string | undefined;
        members(roomId: string): Array<{
            peerId: string;
            agentRef: string;
            name: string;
        }>;
        link(): RoomLink;
        restricted(conversationId: string, agentId: string): ReturnType<NonNullable<Parameters<typeof createRouter>[0]["restricted"]>>;
        tainting(conversationId: string, agentId: string): {
            tainted: boolean;
            orgs: string[];
        };
        guest: {
            isMirror(roomId: string, peerId: string): boolean;
            invited(r: any): void | Promise<void>;
            msg(r: any): void | Promise<void>;
            ended(r: any): void | Promise<void>;
            orgs(r: any): void | Promise<void>;
        };
    };
    readonly peersForTest?: {
        reconnectNow(): Promise<void>;
        dropSessions(): Promise<void>;
        openGate(): Promise<void>;
        markCutInStore(id: string): void;
    };
    readonly testCloudNames?: {
        hold(on: boolean): void;
        failDelete(on: boolean): void;
        oldCloud(on: boolean): void;
        lookup(name: string): {
            instanceId: string;
            publicKey: string;
            revoked: boolean;
        } | undefined;
        registered(instanceId: string): boolean;
        revoke(name: string): void;
        take(name: string): void;
        lastRegister(): Record<string, unknown> | undefined;
        approveConnect(p: {
            sub: string;
            email: string;
            verified?: boolean;
            over?: Record<string, unknown>;
            taken?: boolean;
        }): boolean;
    };
    readonly store: Store;
    /** Test seam: link tokens that are still pending. */
    pendingSignInLinks(): number;
    /** A one-time owner sign-in link for this machine (spec 04 section 1). Valid for ten minutes, once. */
    newSignInLink(): string;
    stop(): Promise<void>;
    /** Waits for background work (the fake agent's replies). */
    idle(): Promise<void>;
    /** Test seam (D62): one idle-stop pass over the browser sidecars at the clock's current time. */
    browserSweep(): Promise<void>;
    /** The external agents' listener's base URL, when it runs. */
    readonly externalUrl: string | null;
    /** Test seam: the peer link (C2). */
    readonly peers: PeerLink;
}
/** The local listener's 421: a tunnel (cloudflared) pointed at the UI port carries the public name and lands here. */
export declare const LOCAL_PORT_ONLY = "this is the local port, for 127.0.0.1 and localhost only; point the tunnel at ORCIE_PUBLIC_PORT instead";
/**
 * D85: the owner has the same rights on every address (an instance may run on a cloud desktop where all use is remote). What
 * stays off the public address is only what is not owner UI: test controls, and the routes the CLI calls on the same machine with
 * the service token (the fleet, local sign-in, `2fa reset` and `2fa setup-code`). First-time two-step setup is open there, but only
 * with a one-time setup code that `orcie 2fa setup-code` prints at the machine.
 */
export declare const PUBLIC_DENY: string[];
/** D114: where a host agent's ANTHROPIC_BASE_URL points, on the loopback listener. */
export declare const HOST_TUNNEL_PREFIX = "/host-model";
/** D114 slice 2: the PreToolUse hook's decision endpoint, on the same loopback listener as the tunnel. */
export declare const HOST_HOOK_PATH = "/host-hook/decide";
/** D114 slice 2b: Orcie's tools for host agents over MCP (HTTP), on the same loopback listener. */
export declare const HOST_MCP_PATH = "/host-mcp";
/** 0.0.102: for this long after a name is approved, a tunnel refused with name_unknown is retried every C1_FRESH_RETRY_MS. */
export declare const C1_FRESH_CLAIM_MS = 60000;
export declare const C1_FRESH_RETRY_MS = 10000;
/** The cloud wiring an install gets (C0/C1, D76), kept apart so a test can check what production resolves to whatever main.ts
 *  passes: the cloud client checks key lists against the root pinned in this release (the test cloud's own root only with test
 *  login; a test may inject a whole client), signs with the instance's peer key from its data folder, and the tunnel goes to
 *  RELAY_URL (none with test login unless a test passes its own relay). */
export declare function cloudWiring(o: Pick<ServerOptions, "testLogin" | "relay" | "cloudSignIn" | "localCloud">): {
    root: "pinned" | "test" | "local" | "injected";
    relay?: NonNullable<ServerOptions["relay"]>;
    peerKey: "data_dir";
};
export declare function startServer(given: ServerOptions): Promise<RunningServer>;
