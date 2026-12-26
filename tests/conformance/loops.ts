export {};
function count(ns: number[]): number {
  let result = 0;
  for (let i = 0; i < ns.length; i++) result += ns[i];
  while (result < 0) result++;
  do { result--; } while (result > 5);
  try { if (result === 0) throw new Error("zero"); }
  catch (error) { if (error instanceof Error) return error.message.length; }
  return result;
}
