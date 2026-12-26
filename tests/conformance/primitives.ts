export {};
const cents: bigint = 1_000n;
const token: symbol = Symbol("id");
const ok: boolean = true;
const status: "queued" | "sent" = "sent";
const empty: null = null;
const missing: undefined = undefined;
const sample: unknown = ok;
let untyped: any = sample;
function stop(reason: string): never { throw new Error(reason); }
function log(message: string): void { console.log(message); }
