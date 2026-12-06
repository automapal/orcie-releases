import { type HirePlan, type HirePlanView } from "@orcie/contract";
/** The plan from HR's arguments: closed, each field a string within its limit (control characters removed), size a preset. */
export declare function parseHirePlan(args: unknown): {
    ok: true;
    plan: HirePlan;
} | {
    ok: false;
    error: string;
};
export interface HirePlans {
    propose(v: HirePlanView): void;
    latest(conversationId: string): HirePlanView | undefined;
}
export declare function createHirePlans(publish: (v: HirePlanView) => void): HirePlans;
