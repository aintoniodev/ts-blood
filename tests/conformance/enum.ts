enum Color { Red = "red", Blue = "blue" }
enum Access { Read = 1, Write = Read << 1, Both = Read | Write }
const c: Color = Color.Red;
const s: string = c;
const mask: number = Access.Both;
