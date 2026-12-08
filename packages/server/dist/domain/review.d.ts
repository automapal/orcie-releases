import type { ReviewSource } from "../ports.js";
import { type Member } from "./addressing.js";
/** How many owner posts are read back looking for the latest @mention of an agent; past that, nothing older counts (fail safe). */
export declare const REVIEW_SCAN = 2000;
export interface ReviewDeps {
    readonly src: ReviewSource;
    /** The agent's current name, for its @mention; undefined for an unknown agent (then only the owner's plain posts clear anything). */
    agentName(agentId: string): string | undefined;
    /** Our agents in the room now (the peer marker is pending while any of them hasn't been @mentioned since). */
    members(conversationId: string): readonly Member[];
    isMirror(conversationId: string): boolean;
    /** Trusted rooms (request #87): when its lines are pulled into another conversation, the members' lines count as reviewed. */
    trusted?(conversationId: string): boolean;
    /** Our local label for a peer id (kept after the pairing is cut); undefined if we never had one. */
    peerLabel(peerId: string): string | undefined;
}
export interface Review {
    /** True if the agent's turn here is tainted by unreviewed lines (with `among`, by those of the listed seqs only); `orgs` are the peer ids among them (for `taint_orgs`). */
    tainting(conversationId: string, agentId: string, among?: readonly number[], pulled?: boolean): {
        tainted: boolean;
        orgs: string[];
    };
    /** Seq of the latest local-owner post that @mentions the agent (0 if none). */
    mentionSeq(conversationId: string, agentId: string): number;
    /** Members' lines after the owner's latest post: the owner can clear them by posting. Always false on a mirror. */
    clearable(conversationId: string): boolean;
    /** Our labels for the orgs whose lines are still pending for some agent of ours in the room; [] when none, and on a mirror. */
    peerPending(conversationId: string): string[];
}
export declare function createReview(d: ReviewDeps): Review;
