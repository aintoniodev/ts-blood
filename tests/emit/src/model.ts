export interface Box<T> { value: T }
export type Id = string;
export function box<T>(value: T): Box<T> { return { value }; }
export default class Entry {
  constructor(public readonly name: string) {}
}
