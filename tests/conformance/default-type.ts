interface Box<T = string> { value: T }
const b: Box = { value: "hi" };
class Holder<T = string> { value!: T; }
const s: string = new Holder().value;
