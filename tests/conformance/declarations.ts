export interface Account { readonly id: number }
export interface Account { label?: string }
interface Audited extends Account { updated: number }
const row: Audited = { id: 1, updated: 4 };
const result: number = row.id + row.updated;
enum State { Open, Closed }
let state: State = State.Closed;
