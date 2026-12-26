export {};
type Shape = { kind: "circle"; radius: number } | { kind: "square"; size: number };
function area(shape: Shape): number {
  if (shape.kind === "circle") return shape.radius * shape.radius;
  return shape.size * shape.size;
}
function stringify(x: string | number | null): string {
  if (x == null) return "";
  return typeof x === "string" ? x.toUpperCase() : x.toFixed(2);
}
function label(x?: string): number { return x ? x.length : 0; }
