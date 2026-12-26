type Color = "red" | "green" | "blue";
const primary: Exclude<Color, "green"> = "green";
const nullValue: NonNullable<string | null> = null;
