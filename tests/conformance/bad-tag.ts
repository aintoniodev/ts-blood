type Data = { tag: "ok"; value: string } | { tag: "error"; message: string };
function f(data: Data) { if (data.tag === "ok") return data.message; }
