function show(x: { a: string } | { b: number }) {
  if ("a" in x) return x.b;
}
