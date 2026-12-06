/** Why the cloud has not confirmed yet: it can't be reached, this Mac's clock is more than 5 minutes off, the cloud doesn't have the
 * delete route yet (an older cloud answers a plain 404), or it refused. Shown with `pending`. */
export type CloudDisconnectReason = "cloud_unreachable" | "request_expired" | "cloud_not_updated" | "cloud_refused";
export type CloudDisconnectResult = {
    readonly disconnected: true;
    readonly cloud: "deleted" | "pending";
    readonly reason?: CloudDisconnectReason;
};
export type CloudDisconnectError = "twofa_required" | "not_registered" | "public_fixed";
