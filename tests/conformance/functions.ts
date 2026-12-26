export {};
function combine(a: number, b = 4, ...more: number[]): number {
  let total = a + b;
  for (const n of more) total += n;
  return total;
}
const plus: (n: number) => number = n => n + 1;
const answer: number = plus(combine(1, 2, 3));
