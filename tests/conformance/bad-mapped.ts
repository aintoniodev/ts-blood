type Complete<T> = { [K in keyof T]-?: T[K] };
const item: Complete<{ value?: number }> = {};
