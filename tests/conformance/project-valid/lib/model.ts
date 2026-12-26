export interface Item<T> { id: number; value: T }
export function wrap<T>(id: number, value: T): Item<T> { return { id, value }; }
