export declare const SEARCH_LIMITS: {
    readonly queryMin: 2;
    readonly queryMax: 200;
    readonly limitMax: 50;
    readonly limitDefault: 20;
    readonly snippetMax: 300;
};
/**
 * One matching message. `snippet` is plain text around the match (never markup; render it as text), at most 300 characters;
 * `marks` are [start, end) character offsets in `snippet` to highlight. A reply carries `parentSeq` so the client can open its
 * thread. Owner results may carry `tainted`; members and viewers never get that field.
 */
export interface SearchHit {
    readonly conversationId: string;
    readonly seq: number;
    readonly parentSeq?: number;
    readonly senderId: string;
    readonly senderName: string;
    readonly senderRole: "owner" | "member" | "agent" | "system";
    readonly createdAt: string;
    readonly snippet: string;
    readonly marks: ReadonlyArray<readonly [number, number]>;
    readonly tainted?: true;
}
/**
 * GET /api/search?q=<text>&conversationId=<id>&limit=<n>&before=<cursor>. Any approved person (access "viewer").
 * - `q`: 2 to 200 characters. Words are matched as plain words (all must appear, prefix match on the last one); quotes,
 *   operators and wildcards have no special meaning, so no query can widen what is searched.
 * - Visibility is the same as reading: the owner searches every conversation, retired agents' DMs and archived rooms included;
 *   a member or viewer only the conversations granted to them, and an ungranted `conversationId` gives an empty result,
 *   exactly like a conversation that does not exist. Results never include owner-only data (work logs, taint) for members.
 * - Newest first. `nextBefore` is an opaque cursor for the next page, absent on the last one.
 * - 400 bad_query for a missing, short or long `q`, or a bad limit. Deleting a conversation removes it from the index.
 */
export interface SearchBody {
    readonly results: readonly SearchHit[];
    readonly nextBefore?: string;
}
