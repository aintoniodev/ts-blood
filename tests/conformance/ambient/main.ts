import { read } from "ledger";
export const amount: number = read("invoice").amount;
