// The Docker VM all agents share (Colima on a Mac). D75: the server reads and resizes it itself; it runs as the owner's user
// and already drives `docker`, so `colima` gives it nothing new. The binary is resolved once at startup from the standard install
// places only, and called with execFile and fixed arguments, never a shell string.
//
// GET /api/system/vm -> VmStatus. The owner only; never agents, API keys, peers or MCP. The warnings and the free disk are sent to
//                       any owner session, even one without two-step sign-in, so a filling disk is never missed. `detail` (the
//                       Mac's hardware, the VM's sizes and use, the limits) only goes to a session that passed two-step sign-in;
//                       otherwise the field is left out, never null.
// PUT /api/system/vm {cpus, memGiB, diskGiB, confirm: true} -> 202 VmResizeAccepted. Owner with two-step sign-in and CSRF.
//                       Whole numbers within `recommendedMax`, else 400 `bad_size`; a smaller disk than now is 400 `disk_shrink`
//                       (the disk can only grow); missing confirm is 400 `confirm_needed`; a session without two-step
//                       sign-in is 403 `twofa_required`; a runtime other than Colima is 409
//                       `not_resizable`; a resize already running is 409 `busy`. Nothing runs before every check passes.
//                       Restarts the VM: running turns, every browser sidecar and every other container in that VM stop
//                       (`alsoStops`). `state` stays "restarting" until it ends "ok" or "failed" (with `reason`) after a fixed
//                       timeout; it never stays "restarting". Audited with the old size, the new size, who asked and the result.
/** Free disk below this many GiB raises `low_disk`. */
export const VM_LOW_DISK_GIB = 15;
