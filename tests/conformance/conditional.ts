export {};
type Unpack<T> = T extends Promise<infer U> ? U : T;
type Strings<T> = T extends string ? T : never;
const x: Unpack<Promise<number>> = 4;
const y: Strings<1 | "yes" | 2> = "yes";
const z: Awaited<Promise<Promise<boolean>>> = true;
