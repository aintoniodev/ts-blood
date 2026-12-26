function label<T extends { id: number }>(x: T) { return x.id; }
const bad = label({ id: "x" });
