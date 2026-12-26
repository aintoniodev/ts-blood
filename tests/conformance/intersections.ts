export {};
type Entry = { id: number } & { active: boolean };
const item: Entry = { id: 3, active: true };
const map: { [key: string]: Entry } = { user: item };
const id: number = map.user.id;
