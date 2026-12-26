export {};
class A { a = 1; }
class B { b = "hi"; }
function read(x: A | B): number {
  if (x instanceof A) return x.a;
  return x.b.length;
}
function byKey(x: { id: number } | { label: string }): number {
  if ("id" in x) return x.id;
  return x.label.length;
}
