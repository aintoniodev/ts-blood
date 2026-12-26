type Resolve<T> = T extends string ? boolean : number;
const invalid: Resolve<"hello"> = 42;
