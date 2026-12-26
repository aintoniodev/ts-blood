export {};
interface Tree { value: number; left?: Tree; right?: Tree }
const root: Tree = { value: 1, left: { value: 2 } };
const value: number = root.left!.value;
type List<T> = { head: T; tail: List<T> | null };
const list: List<number> = { head: 1, tail: { head: 2, tail: null } };
type Nested = number | Nested[];
const a: Nested = [1, [2, [3]]];
