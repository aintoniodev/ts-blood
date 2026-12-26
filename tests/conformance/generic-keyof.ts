export function get<T, K extends keyof T>(source: T, key: K): T[K] {
  return source[key];
}
const value: number = get({ id: 1, label: "ready" }, "id");
