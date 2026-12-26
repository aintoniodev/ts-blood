export {};
interface Named { readonly name: string; greet(): string }
class Base { readonly name: string; constructor(name: string) { this.name = name; } }
class User extends Base implements Named {
  greet(): string { return this.name.toUpperCase(); }
}
class Holder<T> {
  constructor(public readonly value: T) {}
  read(): T { return this.value; }
}
const holder = new Holder(42);
const x: number = holder.read();
