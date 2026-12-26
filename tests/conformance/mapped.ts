export {};
interface Item { readonly id: number; label?: string }
type Mutable<T> = { -readonly [K in keyof T]-?: T[K] };
type Patch<T> = { readonly [K in keyof T]?: T[K] };
const item: Mutable<Item> = { id: 1, label: "x" };
item.id = 2;
const update: Patch<Item> = { label: item.label };
const key: keyof Item = "id";
const id: Item["id"] = item[key];
