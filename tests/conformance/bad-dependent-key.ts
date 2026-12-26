function get<T, K extends keyof T>(source: T, key: K): T[K] { return source[key]; }
const bad = get({ id: 1 }, "name");
