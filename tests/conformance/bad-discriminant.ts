type Entry = { kind: "a"; a: string } | { kind: "b"; b: number };
const bad: Entry = { kind: "a", a: "ok", b: 2 };
