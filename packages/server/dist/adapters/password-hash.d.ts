export declare const SCRYPT: {
    readonly logN: 17;
    readonly r: 8;
    readonly p: 1;
    readonly saltBytes: 16;
    readonly keyBytes: 32;
};
export declare const PASSWORD_MIN = 12;
export declare const PASSWORD_MAX = 256;
export type PasswordRefusal = "password_too_short" | "password_too_long" | "password_too_common";
/** Whether the password may be set, or why not. Length counts characters as typed (code points). */
export declare function passwordRefusal(p: unknown): PasswordRefusal | undefined;
export declare function hashPassword(password: string): Promise<string>;
/** Whether `password` matches `stored`; a malformed or unknown-format hash never matches. Compared in constant time. */
export declare function verifyPassword(password: string, stored: string): Promise<boolean>;
export declare const dummyHash: () => Promise<string>;
