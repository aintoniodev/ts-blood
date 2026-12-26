function map<T, U>(x: T, f: (v: T) => U): U { return f(x); }
const x: number = map("hi", s => s.length);
function first<T>(a: T, b: T): T { return a; }
const count: number = first(1, 2);
function plusOne<T extends number>(n: T): number { return n + 1; }
