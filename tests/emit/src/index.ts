import Entry, { Box, type Id, box } from "./model.js";
export { Box, box } from "./model.js";

enum Access { Read = 1, Write = Read << 1, Both = Read | Write }
namespace Rules {
  export const step = 2;
  export function scale(value: number): number { return value * step; }
}

const cell: Box<number>=box<number>(5);
const key: Id = "type: { should: survive }";
const row = new Entry(key);
const render = (val: number): string => `${row.name}:${Rules.scale(val)}`;
const output = { label: render(cell.value!), mask: Access.Both } satisfies { label: string; mask: number };

console.log(JSON.stringify(output));
