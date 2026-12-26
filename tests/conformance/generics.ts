export {};
interface Box<T> { value: T }
type Pair<T> = [T, T];
function pair<T>(a: T, b: T): Pair<T> { return [a, b]; }
function read<T>(box: Box<T>): T { return box.value; }
const names: Pair<string> = pair<string>("a", "b");
const first: string = read({ value: "Ada" });
const count: number = read<number>({ value: 42 });
