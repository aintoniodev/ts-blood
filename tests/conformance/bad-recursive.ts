interface Tree { value: number; left?: Tree }
const root: Tree = { value: 1, left: { value: "oops" } };
