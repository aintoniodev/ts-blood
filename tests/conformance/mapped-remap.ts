type Getters<T> = { [K in keyof T as `get${Capitalize<string & K>}`]: () => T[K] };
type Data = { id: number; label: string };
const getters: Getters<Data> = { getId: () => 1, getLabel: () => "ok" };
const id: number = getters.getId();
