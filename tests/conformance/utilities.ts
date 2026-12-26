export {};
type User = { id: number; name: string; tag?: string };
const p: Partial<User> = { name: "Ana" };
const u: Required<User> = { id: 1, name: "a", tag: "x" };
const r: Readonly<User> = u;
const pick: Pick<User, "id"> = { id: r.id };
const omit: Omit<User, "name"> = pick;
const record: Record<"de" | "en", number> = { de: 1, en: 2 };
type Choice = "red" | "blue" | "green";
const a: Extract<Choice, "blue" | "red"> = "blue";
const b: Exclude<Choice, "red"> = "green";
const c: NonNullable<number | null | undefined> = record.en;
function size(s: string): number { return s.length; }
const d: ReturnType<typeof size> = c;
