/** Conversation, agent, file and person ids. Nothing else is accepted in a URL. */
export declare const ID_PATTERN: RegExp;
export declare function isValidId(value: unknown): value is string;
/** Per-conversation message number: a positive safe integer, never reused. */
export declare function isValidSeq(value: unknown): value is number;
