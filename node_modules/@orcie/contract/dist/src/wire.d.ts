export type Wire<T> = {
    readonly [K in keyof T]-?: Exclude<T[K], undefined>;
};
