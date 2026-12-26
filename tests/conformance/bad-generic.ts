interface Box<T> { value: T }
const box: Box<number> = { value: "oops" };
function identity<T>(arg: T): T { return arg; }
identity<string>(12);
