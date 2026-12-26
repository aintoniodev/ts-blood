class Identity { id<T>(v: T): T { return v; } }
const n: number = new Identity().id("bad");
