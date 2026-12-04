import type { RoutePolicy } from "./index.js";
/**
 * M1 route table. Anything not listed is owner-only (default deny, spec 04 section 4).
 * An owner whose second factor is still pending is refused on every route except `session`
 * and `health` (spec 04 section 2).
 * Access meaning:
 *   health  - data-free, the only public route
 *   local   - no sign-in only for a local request (loopback socket, local Host, no proxy
 *             headers); everyone else needs an owner session
 *   session - any signed-in session
 *   viewer  - approved person with a grant for the target (read). On list-style routes with no
 *             single target (events, conversation list, search) any approved person may call
 *             them and results are filtered by that person's grants.
 *   member  - approved person with a grant and "can send" (write)
 *   owner   - owner session that passed the second factor
 */
export declare const M1_ROUTES: readonly RoutePolicy[];
