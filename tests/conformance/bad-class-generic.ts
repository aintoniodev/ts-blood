class Box<T> { constructor(public value: T) {} }
const count: number = new Box("oops").value;
