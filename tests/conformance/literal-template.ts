export {};
type EventName<T extends string> = `on${Capitalize<T>}`;
const click: EventName<"click"> = "onClick";
const message: string = `a: ${{ id: 1 }.id}`;
