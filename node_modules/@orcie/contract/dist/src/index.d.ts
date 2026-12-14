/** Who may call a route. Anything not registered is treated as "owner". */
export type Access = "owner" | "member" | "viewer" | "session" | "health" | "public" | "local";
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export interface RoutePolicy {
    readonly method: HttpMethod;
    /** Path pattern such as "/api/conversations/:id/messages". */
    readonly pattern: string;
    readonly access: Access;
}
/** Same body for every locked attempt, whichever scope tripped (spec 04 section 2). */
export interface TooManyAttempts {
    readonly error: "too_many_attempts";
}
/** Status route body: release version and build id, nothing else (scenario 30). */
export interface StatusBody {
    readonly version: string;
    readonly build: string;
}
/** Upload response: final address and the type the server detected (spec 03 section 5). */
export interface UploadResponse {
    readonly url: string;
    readonly contentType: string;
    readonly name: string;
    readonly size: number;
}
export * from "./ids.js";
export * from "./events.js";
export * from "./session.js";
export * from "./twofa.js";
export * from "./people.js";
export * from "./vault.js";
export * from "./routes.js";
export * from "./harness.js";
export * from "./conversations.js";
export * from "./agents.js";
export * from "./reminders.js";
export * from "./requests.js";
export * from "./search.js";
export * from "./files.js";
export * from "./autonomy.js";
export * from "./tasks.js";
export * from "./external.js";
export * from "./peers.js";
export * from "./room-frames.js";
export * from "./cloud-connect.js";
export * from "./room-views.js";
export * from "./browser.js";
export * from "./providers.js";
export * from "./names.js";
export * from "./usage.js";
export * from "./invite-request.js";
export * from "./seal-vector.js";
export * from "./pair-vector.js";
export * from "./system-vm.js";
export * from "./cloud-disconnect.js";
export * from "./member-access.js";
export * from "./doctor.js";
