class Base { constructor(protected x: number) {} }
class Derived extends Base { value(): number { return this.x; } }
const x: number = new Derived(3).value();
class Field {
  private raw = 1;
  static title = "number";
  static heading(): string { return this.title; }
  get value(): number { return this.raw; }
  set value(n: number) { this.raw = n; }
}
const y: number = new Field().value;
