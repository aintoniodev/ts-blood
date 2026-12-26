export async function next(input: Promise<number>): Promise<string> {
  const count = await input;
  return count.toFixed(2);
}
const work: Promise<string> = next(Promise.resolve(2));
