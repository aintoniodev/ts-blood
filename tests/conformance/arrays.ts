export {};
const values: number[] = [1, 2, 3];
const names: string[] = values.map(value => value.toFixed(2));
const tuple: [number, string] = [values[0], names[0]];
const [first, second] = tuple;
const result: string = first.toString() + second;
