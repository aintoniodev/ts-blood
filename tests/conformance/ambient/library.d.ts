declare module "ledger" {
  export interface Entry { readonly amount: number }
  export function read(id: string): Entry;
}
