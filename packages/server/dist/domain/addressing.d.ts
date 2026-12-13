export interface Member {
    readonly id: string;
    readonly name: string;
}
export interface Addressing {
    readonly asked: ReadonlySet<string>;
    readonly mentioned: ReadonlySet<string>;
}
/**
 * D111: duplicate names across Orcies. `@name@<orcie>` names the agent of that Orcie; a plain `@name` reaches the agent of the
 * sender's own Orcie. `self`: the names this Orcie goes by (its org label, its cloud name), so `@name@<self>` is a local agent.
 * `qualifiedOnly`: local agents a plain name does not reach, because the sender's own Orcie has an agent of the same name in
 * the room (a guest's post on the host); only `@name@<self>` asks them. Rooms without a clash never set it.
 */
export interface OrgScope {
    readonly self?: readonly string[];
    readonly qualifiedOnly?: ReadonlySet<string>;
}
/** `@name@<org>`: the agent `name` of that other Orcie. */
export declare const atOrg: (name: string, org: string) => RegExp;
/** A plain `@name` (no `@<orcie>` after it). */
export declare const atPlain: (text: string, name: string) => boolean;
/**
 * Owner: a name as a whole word, `@name`, or "name," / "name:" at the start asks that agent. Agents: only `@name` or a leading
 * "name," / "name:" asks; a bare name is a mention in passing. "@here", "everyone", "each of you" ask every member.
 * `atOnly` is the per-conversation "ask only with @" switch (default off, owner messages only).
 */
export declare function addressing(text: string, from: "owner" | "agent", members: readonly Member[], opts?: {
    atOnly?: boolean;
    scope?: OrgScope;
}): Addressing;
/**
 * Who a new message wakes. An owner message naming agents wakes only them; one naming nobody wakes every member. An agent
 * message wakes only the agents it asks (never itself). Everyone else sees it on their next turn.
 */
export declare function wakeTargets(msg: {
    text: string;
    senderId: string;
    senderRole: "owner" | "member" | "agent" | "system";
}, members: readonly Member[], opts?: {
    atOnly?: boolean;
    scope?: OrgScope;
}): {
    woken: string[];
    asked: ReadonlySet<string>;
};
/** Members named with `@name` in a text. Broadcast forms (@all, everyone) and bare names do not count. */
export declare function namedWithAt(text: string, members: readonly Member[], scope?: OrgScope): string[];
/** Two names clash when they compare equal NFC and case-folded (as room labels do). */
export declare const nameKey: (s: string) => string;
/**
 * D111, host side: which of one guest Orcie's agents a room message wakes there. A person's post wakes every one of them (guest
 * turns, unchanged), except an agent whose name a local agent also has: a plain `@name` means the local one, so the guest's is
 * left out unless the text names it `@name@<its orcie>`. An agent's post wakes only the guest agents it names, as an agent's post
 * does locally (`wakeTargets`): `@name@<its orcie>`, a plain `@name` that no local agent has, or @here / everyone.
 */
export declare function guestWake(text: string, guests: readonly Member[], localNames: readonly string[], guestOrg: string, from?: "person" | "agent"): string[];
/** D111: the one-line notice when an agent joins a room that already has one of the same name. */
export declare const clashNotice: (name: string, theirOrg: string) => string;
