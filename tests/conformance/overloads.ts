export function parse(x: string): number;
export function parse(x: number): string;
export function parse(x: string | number): number | string {
  return typeof x === "string" ? 1 : "one";
}
const a: number = parse("one");
const b: string = parse(1);
