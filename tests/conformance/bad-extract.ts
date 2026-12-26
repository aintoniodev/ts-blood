type Item<T> = T extends (infer U)[] ? U : T;
const x: Item<string[]> = 123;
