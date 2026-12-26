export {};
type Reply = { tag: "hit"; value: number } | { tag: "miss"; message: string };
function score(x: Reply): number {
  switch (x.tag) {
    case "hit": return x.value;
    case "miss": return x.message.length;
  }
}
