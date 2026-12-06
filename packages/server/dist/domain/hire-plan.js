// HR's proposed plan (propose_plan; the onboarding window, legacy parity). HR fills in the plan the owner sees beside its chat;
// the owner edits it and sends it back to HR, which hires with hire_agent as always. A plan hires nothing, so it is allowed in a
// tainted turn too, marked `tainted` so the page can say so. Only HR, only in its own DM. Kept in memory, latest per DM.
import { HIRE_PLAN_LIMITS, HIRE_PLAN_SIZES } from "@orcie/contract";
import { normalizeText } from "./memory-block.js";
const FIELDS = Object.keys(HIRE_PLAN_LIMITS);
/** The plan from HR's arguments: closed, each field a string within its limit (control characters removed), size a preset. */
export function parseHirePlan(args) {
    if (typeof args !== "object" || args === null || Array.isArray(args))
        return { ok: false, error: "the plan must be an object" };
    const a = args;
    const plan = {};
    for (const k of Object.keys(a)) {
        if (k === "size")
            continue;
        if (!FIELDS.includes(k))
            return { ok: false, error: `unknown field ${k.slice(0, 40)}` };
        const v = a[k];
        if (typeof v !== "string")
            return { ok: false, error: `${k} must be text` };
        const t = normalizeText(v).trim();
        if ([...t].length > HIRE_PLAN_LIMITS[k])
            return { ok: false, error: `${k} is too long (at most ${HIRE_PLAN_LIMITS[k]} characters)` };
        if (t !== "")
            plan[k] = t;
    }
    if (a["size"] !== undefined) {
        if (!HIRE_PLAN_SIZES.includes(a["size"]))
            return { ok: false, error: "size must be small, standard or large" };
        plan["size"] = a["size"];
    }
    if (Object.keys(plan).length === 0)
        return { ok: false, error: "give at least one field of the plan" };
    return { ok: true, plan: plan };
}
export function createHirePlans(publish) {
    const byDm = new Map();
    return {
        propose(v) { byDm.set(v.conversationId, v); publish(v); },
        latest: (cid) => byDm.get(cid),
    };
}
