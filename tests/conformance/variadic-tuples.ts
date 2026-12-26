const tuple: [number, ...string[]] = [1, "a", "b"];
const named: [left: number, right?: string] = [1];
const count: number = named[0];
const a = [1, 2] as const;
const b: readonly number[] = a;
