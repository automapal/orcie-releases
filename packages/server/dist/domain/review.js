// D91 clear rule (owner, 2026-12-07; amended the same day). Pure logic over ReviewSource; no storage of its own.
//
// - Untrusted lines at or before the latest local-owner message count as reviewed: a plain owner post clears members' lines,
//   and an agent's tainted line whose `taint_orgs` is empty (narrow form: it counts as a member line).
// - A peer line (another Orcie's, `senderOrg`) and an agent line with `taint_orgs` count as reviewed for an agent only when a later
//   local-owner post @mentions that agent by name. "@all", "@here", "@everyone" and bare names don't count.
// - `tainting` is per agent and feeds the router. `clearable` and `peerPending` are per room, for the owner's marker; both are
//   false / [] on a mirror (the owner there can't clear the host's lines).
import { namedWithAt } from "./addressing.js";
/** How many owner posts are read back looking for the latest @mention of an agent; past that, nothing older counts (fail safe). */
export const REVIEW_SCAN = 2000;
export function createReview(d) {
    function mentionSeqs(conversationId, agents) {
        const out = new Map(agents.map((a) => [a.id, 0]));
        if (agents.length === 0)
            return out;
        let left = agents.length;
        for (const p of d.src.ownerPostsDesc(conversationId, REVIEW_SCAN)) {
            for (const id of namedWithAt(p.text, agents))
                if (out.get(id) === 0) {
                    out.set(id, p.seq);
                    left--;
                }
            if (left === 0)
                break;
        }
        return out;
    }
    const memberOf = (agentId) => { const name = d.agentName(agentId); return name ? [{ id: agentId, name }] : []; };
    const labelOf = (key) => key.startsWith("label:") ? key.slice(6) || "another Orcie" : d.peerLabel(key) ?? "another Orcie";
    return {
        mentionSeq: (c, a) => mentionSeqs(c, memberOf(a)).get(a) ?? 0,
        tainting(conversationId, agentId) {
            const members = d.src.memberLineAfter(conversationId, d.src.lastOwnerSeq(conversationId));
            const orgs = d.src.peerKeysAfter(conversationId, mentionSeqs(conversationId, memberOf(agentId)).get(agentId) ?? 0);
            return { tainted: members || orgs.length > 0, orgs };
        },
        clearable(conversationId) {
            if (d.isMirror(conversationId))
                return false;
            return d.src.memberLineAfter(conversationId, d.src.lastOwnerSeq(conversationId));
        },
        peerPending(conversationId) {
            if (d.isMirror(conversationId))
                return [];
            const agents = d.members(conversationId);
            // With no agent of ours in the room, a peer line is pending until any owner post: nobody it could taint is here.
            const from = agents.length === 0 ? d.src.lastOwnerSeq(conversationId) : Math.min(...mentionSeqs(conversationId, agents).values());
            return [...new Set(d.src.peerKeysAfter(conversationId, from).map(labelOf))].sort((a, b) => a.localeCompare(b));
        },
    };
}
