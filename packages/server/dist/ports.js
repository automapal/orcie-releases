/** A turn the provider ended with its own structured error code (P0b); any other failure is a plain Error. */
export class ProviderTurnError extends Error {
    code;
    constructor(message, code) {
        super(message);
        this.code = code;
    }
}
export class InviteError extends Error {
    code;
    constructor(code) {
        super(code);
        this.code = code;
        this.name = "InviteError";
    }
}
