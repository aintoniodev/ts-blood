export function isString(x: unknown): x is string { return typeof x === "string"; }
export function lengthOf(x: unknown) { if (isString(x)) return x.length; return 0; }
type Reply = { ok: true; value: number } | { ok: false; message: string };
export function read(x: Reply) { if (x.ok) return x.value; return x.message; }
