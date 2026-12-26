export {};
const map = { blue: "#00f", red: "#f00" } satisfies Record<string, string>;
const label = "blue" as const;
const value: string = map[label];
const coordinates = [1, 2] as const;
const [x, y] = coordinates;
