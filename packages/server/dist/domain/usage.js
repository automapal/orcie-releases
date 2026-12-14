// D120: who used which agent. One counter per (UTC day, person, agent, provider and model): turns and tokens, bumped once at the end of each turn by
// the code that bumps agent_usage. Counts only: no message text, no conversation id, no tool arguments.
//
// Who a turn counts to: the person whose message started it, read from the newest line of the turn's batch that isn't a notice.
//   - the owner (or a co-owner, D115) or a member: their person key (a member's DM counts to that member);
//   - a guest's line in a shared room (C4, senderOrg set): "guest:<org>", never a person on our side;
//   - another agent's line: whoever the turn that posted it counted to, so a chain counts to the person who started it. Kept per
//     (agent, conversation) in memory: a turn's own reply is exact; a line a tool posts elsewhere takes the agent's turn running
//     there, else its latest running turn. After a restart an older chain counts to Agents and reminders (backend on d43bb5eb);
//   - nothing but reminders or wakes: "system" (Agents and reminders).
import { usageCost, usageRangeDays, USAGE_PRICES_DATE } from "@orcie/contract";
import { utcDay } from "./budget.js";
export const USAGE_SYSTEM = "system";
export const USAGE_KEEP_DAYS = 31;
/** D114's host agents' provider id; their model tunnel goes to Claude. */
export const USAGE_HOST_PROVIDER = "host";
/** `personKey` maps a line's sender id to a person key (the first owner's lines carry "owner"). */
export function createUsageCounter(d) {
    const lineKey = (agentId, conversationId) => `${agentId}\u0000${conversationId}`;
    const lines = new Map(); // (agent, conversation) → who that agent's latest line there counts to
    const running = new Map(); // agent → its running turns: conversation → payer, in start order
    const remember = (k, v) => { lines.delete(k); lines.set(k, v); if (lines.size > 5000)
        lines.delete(lines.keys().next().value); };
    let prunedOn = "";
    return {
        payer(conversationId, batch) {
            for (let i = batch.length - 1; i >= 0; i--) {
                const m = batch[i];
                if (m.senderRole === "system")
                    continue;
                if (m.senderOrg)
                    return `guest:${m.senderOrg}`;
                if (m.senderRole === "agent")
                    return lines.get(lineKey(m.senderId, conversationId)) ?? USAGE_SYSTEM;
                return d.personKey(m.senderId);
            }
            return USAGE_SYSTEM;
        },
        started(agentId, conversationId, payer) {
            const r = running.get(agentId) ?? new Map();
            r.delete(conversationId);
            r.set(conversationId, payer);
            running.set(agentId, r);
            remember(lineKey(agentId, conversationId), payer);
        },
        ended(agentId, conversationId) {
            const r = running.get(agentId);
            if (!r)
                return;
            r.delete(conversationId);
            if (r.size === 0)
                running.delete(agentId);
        },
        posted(agentId, conversationId) {
            const r = running.get(agentId);
            if (!r || r.size === 0)
                return;
            const payer = r.get(conversationId) ?? [...r.values()].pop();
            remember(lineKey(agentId, conversationId), payer);
        },
        count({ agentId, providerId, model, payer, inputTokens, outputTokens, estimated, turn }) {
            const now = d.now();
            const day = utcDay(now);
            const n = (v) => (Number.isFinite(v) && v > 0 ? Math.round(v) : 0);
            const name = payer === USAGE_SYSTEM || payer.startsWith("guest:") ? undefined : d.personName?.(payer);
            if (name)
                d.store.setName(payer, name);
            d.store.add({ day, personKey: payer, agentId, providerId: providerId.slice(0, 40), model: model.slice(0, 120), turns: turn ? 1 : 0, inputTokens: n(inputTokens), outputTokens: n(outputTokens), estTurns: turn && estimated ? 1 : 0 });
            if (prunedOn !== day) {
                prunedOn = day;
                d.store.prune(utcDay(new Date(now.getTime() - (USAGE_KEEP_DAYS - 1) * 86_400_000)));
            }
        },
    };
}
/** The first day of a range ending today (UTC). */
export const usageFromDay = (range, now) => utcDay(new Date(now.getTime() - (usageRangeDays(range) - 1) * 86_400_000));
/** A person key's name: Agents and reminders, Guests from <org>, the person's current or last-seen name. */
export function usagePersonName(key, current, lastSeen) {
    if (key === USAGE_SYSTEM)
        return "Agents and reminders";
    if (key.startsWith("guest:"))
        return `Guests from ${key.slice(6)}`;
    return current(key) ?? lastSeen.get(key) ?? "A removed person";
}
/**
 * The page's view: rows summed per person, per agent and per pair, most turns first. Each row is priced by the provider and model
 * it ran on (a row from before that was kept: the agent's now); a subscription is "included", a model with no price makes the
 * cost null.
 */
export function usageView(range, rows, since, agent, person) {
    const zero = () => ({ turns: 0, inputTokens: 0, outputTokens: 0, estTurns: 0, cost: 0, noPrice: false, included: false, billed: false });
    const pairs = new Map();
    for (const r of rows) {
        const k = `${r.personKey}\u0000${r.agentId}`;
        const a = pairs.get(k) ?? { ...zero(), person: r.personKey, agent: r.agentId };
        a.turns += r.turns;
        a.inputTokens += r.inputTokens;
        a.outputTokens += r.outputTokens;
        a.estTurns += r.estTurns;
        const ag = r.providerId ? { providerId: r.providerId, model: r.model } : agent(r.agentId);
        // A host agent (D114) takes the cost rule of the provider behind its model tunnel: Claude (2229b0a2).
        const c = ag ? usageCost(ag.providerId === USAGE_HOST_PROVIDER ? "claude" : ag.providerId, ag.model, r.inputTokens, r.outputTokens) : null;
        if (c === "included")
            a.included = true;
        else if (c === null) {
            a.noPrice = true;
            a.billed = true;
        }
        else {
            a.cost += c;
            a.billed = true;
        }
        pairs.set(k, a);
    }
    const add = (into, p) => { into.turns += p.turns; into.inputTokens += p.inputTokens; into.outputTokens += p.outputTokens; into.estTurns += p.estTurns; into.cost += p.cost; into.noPrice ||= p.noPrice; into.included ||= p.included; into.billed ||= p.billed; };
    const byPerson = new Map(), byAgent = new Map();
    for (const p of pairs.values()) {
        add(byPerson.get(p.person) ?? (byPerson.set(p.person, zero()), byPerson.get(p.person)), p);
        add(byAgent.get(p.agent) ?? (byAgent.set(p.agent, zero()), byAgent.get(p.agent)), p);
    }
    const money = (a) => ({ ...(a.billed ? { costUsd: a.noPrice ? null : Math.round(a.cost * 10_000) / 10_000 } : {}), ...(a.included ? { included: true } : {}) });
    const line = (key, name, a) => ({ key, name, turns: a.turns, inputTokens: a.inputTokens, outputTokens: a.outputTokens, estTurns: a.estTurns, ...money(a) });
    const order = (x, y) => y.turns - x.turns || (x.name ?? "").localeCompare(y.name ?? "");
    return {
        range, ...(since ? { since } : {}), pricesDate: USAGE_PRICES_DATE,
        people: [...byPerson].map(([k, a]) => line(k, person(k), a)).sort(order),
        agents: [...byAgent].map(([k, a]) => line(k, agent(k)?.name ?? "A laid-off agent", a)).sort(order),
        pairs: [...pairs.values()].map((p) => ({ person: p.person, agent: p.agent, turns: p.turns, inputTokens: p.inputTokens, outputTokens: p.outputTokens, estTurns: p.estTurns, ...money(p) })).sort((x, y) => y.turns - x.turns),
    };
}
