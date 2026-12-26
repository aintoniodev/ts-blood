import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { corpus } from './tools.mjs';

// Each domain has distinct resources, workflows and policies. No random data,
// external downloads, generated JS or precomputed compiler outputs.
const domains = [
  ['billing', 'Invoice', 'Charge', 'Discount', 'Credit', 'Refund', 'Tax', 'Balance', 'Payment', 'Payout', 'Quote', 'Fee', 'Rate'],
  ['fulfillment', 'Shipment', 'Parcel', 'Delivery', 'Courier', 'Manifest', 'Dispatch', 'Return', 'Pickup', 'Route', 'Tracking', 'Container', 'Carrier'],
  ['inventory', 'Stock', 'Product', 'Warehouse', 'Batch', 'Sku', 'Bin', 'Reserve', 'Shipment', 'Unit', 'Transfer', 'Supply', 'Shelf'],
  ['accounts', 'User', 'Team', 'Member', 'Tenant', 'Role', 'Profile', 'Invitation', 'Device', 'Grant', 'Contact', 'Address', 'Session'],
  ['support', 'Ticket', 'Agent', 'Message', 'Escalation', 'Queue', 'Case', 'Priority', 'Reply', 'Channel', 'Note', 'Review', 'Request'],
  ['catalog', 'Product', 'Offer', 'Category', 'Collection', 'Tag', 'Brand', 'Listing', 'Variant', 'Bundle', 'Price', 'Media', 'Option'],
  ['orders', 'Order', 'Cart', 'Checkout', 'Purchase', 'Subscription', 'Item', 'Bundle', 'Reservation', 'Basket', 'Receipt', 'Gift', 'Line'],
  ['analytics', 'Visit', 'Metric', 'Report', 'Sample', 'Impression', 'Cohort', 'View', 'Session', 'Goal', 'Segment', 'Event', 'Dashboard'],
  ['marketing', 'Campaign', 'Lead', 'Audience', 'Coupon', 'Promotion', 'Referral', 'Link', 'Banner', 'Ad', 'Channel', 'Reward', 'Partner'],
  ['procurement', 'Vendor', 'Supplier', 'Contract', 'Request', 'Approval', 'Bid', 'Tender', 'Plan', 'Budget', 'Requisition', 'Lot', 'Agreement'],
  ['operations', 'Job', 'Task', 'Incident', 'Service', 'Worker', 'Signal', 'Check', 'Alert', 'Run', 'Action', 'Report', 'Schedule'],
  ['finance', 'Ledger', 'Journal', 'Account', 'Asset', 'Deposit', 'Claim', 'Expense', 'Transfer', 'Fund', 'Budget', 'Entry', 'Cash'],
];
const topics = [
  'Summary', 'History', 'Policy', 'Audit', 'Limits', 'Status', 'Activity', 'Export', 'Detail', 'Rollup',
  'Review', 'Snapshot', 'Routing', 'Lifecycle', 'Change', 'Batch', 'Forecast', 'Scoring', 'Reminder', 'Validation',
  'Assignment', 'Reconciliation', 'Monitoring', 'Ranking', 'Schedule', 'Planning', 'Import', 'Search', 'Report', 'Selection',
];
export const defaults = { domains: 10, modules: 24, entities: 7, ambient: 120 };
const sourcePath = fileURLToPath(import.meta.url);
const generator = createHash('sha256').update(readFileSync(sourcePath)).digest('hex');

const shared = `export interface Entity {
  readonly id: string;
  readonly revision: number;
  createdAt: number;
  updatedAt: number;
}

export type Result<T> =
  | { kind: "ok"; value: T }
  | { kind: "error"; message: string; retryable: boolean };

export interface Page<T> {
  readonly items: T[];
  readonly total: number;
  next?: string;
}

export interface Query {
  from: number;
  until: number;
  minimum: number;
  limit: number;
}

export type Changes<T> = { [K in keyof T]?: T[K] };
export type Snapshot<T> = { readonly [K in keyof T]: T[K] };
export type Payload<T> = T extends Result<infer U> ? U : T;
export type Transport<T> = T extends Promise<infer U> ? U : T;
export type Identified<T> = T extends { readonly id: string } ? Readonly<T> : never;

export type Delta<T> = { readonly [K in keyof T]?: { from: T[K]; to: T[K] } };
export type Rules<T> = { [K in keyof T]?: (value: T[K], model: Readonly<T>) => string | undefined };
export type Columns<T> = { readonly [K in keyof T]?: { header: string; render: (value: T[K]) => string } };
export type Audit<T> = { before: Snapshot<T>; after: Snapshot<T>; changes: Delta<T> };
export type Staged<T> =
  | { stage: "pending"; draft: Partial<T> }
  | { stage: "ready"; change: Audit<T> }
  | { stage: "rejected"; issue: string };

export interface Workspace<T extends Entity> {
  readonly columns: Columns<T>;
  readonly rules: Rules<T>;
  lookup(id: string): Staged<T> | undefined;
  commit(change: Audit<T>): Result<T>;
}

export interface Store<T extends Entity> {
  find(id: string): T | undefined;
  list(query: Query): Page<T>;
  save(item: T): Result<T>;
}

export interface Counter {
  accepted: number;
  rejected: number;
  total: number;
}
`;
const runtime = `import type { Entity, Counter, Query, Result, Page } from "./model";

export function success<T>(value: T): Result<T> {
  return { kind: "ok", value };
}

export function failure<T>(message: string): Result<T> {
  return { kind: "error", message, retryable: false };
}

export function latest<T extends Entity>(a: T, b: T): T {
  return a.revision > b.revision ? a : b;
}

export function visible(row: Entity, query: Query): boolean {
  return row.updatedAt >= query.from && row.updatedAt < query.until;
}

export function emptyCounter(): Counter {
  return { accepted: 0, rejected: 0, total: 0 };
}

export function page<T>(items: T[]): Page<T> {
  return { items, total: items.length };
}

export function readKey<T, K extends keyof T>(item: T, key: K): T[K] {
  return item[key];
}
`;

// Services exist everywhere; only change-management screens maintain draft
// workspaces. This avoids benchmarking the same wide mapped type in every file.
const workflowTopics = new Set(['Audit', 'Change', 'Review', 'Reconciliation', 'Validation']);
function entity(name, domain, topic, seed, workflow) {
  const scale = 1 + (seed * 7) % 31;
  const metric = ['amount', 'weight', 'units', 'duration', 'cost', 'score'][seed % 6];
  const mode = seed % 3;
  const logic = [
    `  let total = 0;
  for (const row of rows) {
    if (row.active && visible(row, query)) total += row.${metric};
  }
  return total;`,
    `  let count = 0;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].${metric} >= query.minimum) count++;
  }
  return count;`,
    `  let best = 0;
  for (const row of rows) {
    if (visible(row, query)) best = Math.max(best, row.${metric});
  }
  return best;`,
  ][mode];
  const label = mode === 0 ? 'sum' : mode === 1 ? 'count' : 'peak';
  const service = `
export interface ${name} extends Entity {
  readonly category: "${domain}.${topic}";
  label: string;
  ${metric}: number;
  active: boolean;
  note?: string;
  tags: string[];
}

export type ${name}Update = Changes<Pick<${name}, "label" | "${metric}" | "active">>;
export type ${name}View = Snapshot<${name}>;
export type ${name}Key = keyof ${name}Update;
export type ${name}Value = ${name}["${metric}"];
export type ${name}Wire = Transport<Promise<${name}View>>;
export type ${name}Event =
  | { type: "created"; row: ${name} }
  | { type: "updated"; id: string; patch: ${name}Update }
  | { type: "removed"; id: string; reason: string };

export function describe${name}(event: ${name}Event): string {
  switch (event.type) {
    case "created": return event.row.label;
    case "updated": return event.patch.label ?? event.id;
    case "removed": return event.id + ": " + event.reason;
  }
}

export function validate${name}(row: ${name}): Result<${name}> {
  if (row.label.length === 0) return failure<${name}>("Name is required");
  if (row.${metric} < 0) return failure<${name}>("Negative ${metric}");
  return success(row);
}

export function patch${name}(row: ${name}, patch: ${name}Update): ${name} {
  const label = patch.label ?? row.label;
  const ${metric} = patch.${metric} ?? row.${metric};
  const active = patch.active ?? row.active;
  return { ...row, label, ${metric}, active, revision: row.revision + 1 };
}

export function ${label}${name}(rows: ${name}[], query: Query): number {
${logic}
}

export class ${name}Service {
  constructor(private readonly store: Store<${name}>, readonly policy: Policy) {}

  load(id: string): Result<${name}> {
    const row = this.store.find(id);
    if (row == null) return failure<${name}>("Missing " + id);
    return validate${name}(row);
  }

  update(id: string, patch: ${name}Update): Result<${name}> {
    const previous = this.load(id);
    if (previous.kind === "error") return previous;
    const updated = patch${name}(previous.value, patch);
    if (updated.${metric} > this.policy.maximum) return failure<${name}>("Limit reached");
    return this.store.save(updated);
  }

  list(query: Query): Page<${name}> {
    const candidates = this.store.list(query);
    const selected: ${name}[] = [];
    for (const row of candidates.items) {
      if (!visible(row, query)) continue;
      if (row.active && row.${metric} >= ${scale}) selected.push(row);
      if (selected.length >= query.limit) break;
    }
    return page(selected);
  }
}

`;
  const editing = workflow ? `export function diff${name}(before: ${name}, after: ${name}): Delta<${name}> {
  return {
    label: { from: before.label, to: after.label },
    ${metric}: { from: before.${metric}, to: after.${metric} },
    active: { from: before.active, to: after.active },
  };
}

export function stage${name}(row: ${name}, update: ${name}Update): Staged<${name}> {
  const after = patch${name}(row, update);
  const changes = diff${name}(row, after);
  const change: Audit<${name}> = { before: row, after, changes };
  if (after.${metric} < 0) return { stage: "rejected", issue: "Invalid ${metric}" };
  return { stage: "ready", change };
}

export const ${name}Rules: Rules<${name}> = {
  label: (value: string) => value.length < 1 ? "Required" : undefined,
  ${metric}: (value: number) => value < 0 ? "Out of range" : undefined,
};

export const ${name}Columns: Columns<${name}> = {
  label: { header: "Name", render: (value: string) => value.trim() },
  ${metric}: { header: "${metric}", render: (value: number) => value.toFixed(2) },
};

export function open${name}(store: Store<${name}>, drafts: Record<string, Staged<${name}> | undefined>): Workspace<${name}> {
  return {
    columns: ${name}Columns, rules: ${name}Rules,
    lookup: (id: string) => drafts[id],
    commit: (change: Audit<${name}>) => store.save(change.after),
  };
}

export function publish${name}(workspace: Workspace<${name}>, id: string): Result<${name}> {
  const draft = workspace.lookup(id);
  if (draft == null) return failure<${name}>("No draft");
  switch (draft.stage) {
    case "pending": return failure<${name}>("Not ready");
    case "rejected": return failure<${name}>(draft.issue);
    case "ready": return workspace.commit(draft.change);
  }
}

` : '';
  return service + editing + `export function summarize${name}(items: ${name}[]): Counter {
  const counter = emptyCounter();
  for (const row of items) {
    if (row.active) counter.accepted++;
    else counter.rejected++;
    counter.total += readKey(row, "${metric}");
  }
  return counter;
}
`;
}

function ambientLibrary(family, count) {
  const concepts = {
    Browser: ['Canvas', 'Keyboard', 'Media', 'Storage', 'Selection', 'Navigation', 'Pointer', 'Viewport', 'Clipboard', 'Document'],
    Runtime: ['Socket', 'Stream', 'Buffer', 'File', 'Process', 'Timer', 'Worker', 'Signal', 'Server', 'Channel'],
    Framework: ['Component', 'Router', 'Renderer', 'Form', 'Store', 'Action', 'Hook', 'Context', 'Provider', 'Boundary'],
  }[family];
  const events = ['Load', 'Change', 'Close', 'Error', 'Ready', 'Open', 'Update', 'Reset', 'Connect', 'Start', 'Stop', 'Flush', 'Sync', 'Detach', 'Resume', 'Focus', 'Select', 'Move', 'Complete', 'Cancel'];
  let text = `declare namespace ${family} {
  interface Subscription { readonly active: boolean; dispose(): void; }
  interface Source<T> { subscribe(listener: (event: T) => void): Subscription; }
  type Options<T> = { readonly [K in keyof T]?: T[K] };
  type Output<T> = T extends Promise<infer U> ? U : T;
`;
  for (let i = 0; i < count; i++) {
    const name = concepts[i % concepts.length] + events[Math.floor(i / concepts.length)];
    const detail = ['string', 'number', 'boolean', 'string[]', '{ x: number; y: number }'][i % 5];
    text += `
  interface ${name}Event {
    readonly type: "${name}";
    readonly timestamp: number;
    readonly detail: ${detail};
    readonly target: string | null;
    readonly bubbles: boolean;
    preventDefault(): void;
    stopPropagation(): void;
  }
  interface ${name}Settings {
    capture: boolean;
    priority: number;
    once: boolean;
    label?: string;
    onError?: (error: Error) => void;
  }
  type ${name}Listener = (event: ${name}Event) => void;
  interface ${name}Source extends Source<${name}Event> {
    readonly current: ${name}Event | undefined;
    readonly options: Options<${name}Settings>;
    add(listener: ${name}Listener, options?: Options<${name}Settings>): Subscription;
    remove(listener: ${name}Listener): void;
    dispatch(event: ${name}Event): boolean;
    next(): Promise<${name}Event>;
  }
  function create${name}(id: string, opts?: Options<${name}Settings>): ${name}Source;
`;
  }
  return text + '}\n';
}

function digestCorpus() {
  const sha = createHash('sha256');
  const files = readdirSync(corpus, { recursive: true })
    .filter(path => path.endsWith('.ts') || path === 'tsconfig.json').sort();
  for (const path of files) sha.update(path).update('\0').update(readFileSync(join(corpus, path))).update('\0');
  return sha.digest('hex');
}

export function generate(settings = defaults) {
  const limits = { domains: domains.length, modules: topics.length, entities: 12, ambient: 200 };
  for (const [k, max] of Object.entries(limits)) {
    if (!Number.isInteger(settings[k]) || settings[k] < 1 || settings[k] > max) {
      throw new Error(`${k} must be an integer in [1, ${max}]`);
    }
  }
  // Remove only this generator's ignored output, never a caller-provided path.
  rmSync(corpus, { recursive: true, force: true });
  let files = 0, lines = 0, declarationLines = 0, bytes = 0;
  function put(path, text) {
    const target = join(corpus, path);
    if (existsSync(target)) throw new Error('Duplicate corpus path: ' + path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
    if (!path.endsWith('.ts')) return;
    const loc = text.split('\n').length - Number(text.endsWith('\n'));
    files++;
    lines += loc;
    if (path.endsWith('.d.ts')) declarationLines += loc;
    bytes += Buffer.byteLength(text);
  }
  put('tsconfig.json', JSON.stringify({
    compilerOptions: {
      strict: true, target: 'es2022', module: 'esnext', moduleResolution: 'bundler',
      noEmit: true, skipLibCheck: false, types: [], rootDir: '.', paths: {
        '@platform/*': ['./packages/platform/src/*'],
        '@domain/*': ['./packages/*/src/index.ts'],
      },
    }, include: ['packages/**/*.ts', 'types/**/*.d.ts'], exclude: ['**/dist/**'],
  }, null, 2) + '\n');
  put('packages/platform/src/model.ts', shared);
  put('packages/platform/src/runtime.ts', runtime);
  put('packages/platform/src/core.ts', 'export * from "./model";\nexport * from "./runtime";\n');
  for (const lib of ['Browser', 'Runtime', 'Framework']) put(`types/${lib}.d.ts`, ambientLibrary(lib, settings.ambient));

  const app = [];
  for (let d = 0; d < settings.domains; d++) {
    const [domain, ...names] = domains[d];
    const dir = `packages/${domain}/src`;
    const previous = domains[(d + settings.domains - 1) % settings.domains][0];
    const exports = ['export { defaultPolicy } from "./domain-policy";', 'export type { Policy } from "./domain-policy";'];
    put(`${dir}/domain-policy.ts`, `export interface Policy { readonly maximum: number; region: string; enabled: boolean }
export const defaultPolicy: Policy = { maximum: ${1000 + d * 75}, region: "${domain}", enabled: true };
`);
    for (let m = 0; m < settings.modules; m++) {
      const topic = topics[m];
      const slug = topic.toLowerCase();
      const workflow = workflowTopics.has(topic);
      const extras = workflow ? ', Delta, Rules, Columns, Audit, Staged, Workspace' : '';
      let source = `import type { Entity, Result, Page, Store, Changes, Snapshot, Transport, Query, Counter${extras} } from "@platform/core";
import { failure, success, emptyCounter, page, visible, readKey } from "@platform/core";
import type { Policy } from "./domain-policy";
import { defaultPolicy as upstreamPolicy } from "@domain/${previous}";

export const ${slug}Limit = Math.min(upstreamPolicy.maximum, ${100 + m * 25});
`;
      for (let i = 0; i < settings.entities; i++) {
        const name = names[i] + topic;
        source += entity(name, domain, slug, d * 79 + m * 13 + i, workflow);
      }
      if (topic === 'Review') {
        const models = names.slice(0, settings.entities);
        const fields = models.map(name => `  readonly ${name.toLowerCase()}: Workspace<${name}${topic}>;`);
        source += `
export interface ${topic}Workspaces {
${fields.join('\n')}
}
export type ${topic}Drafts = { [K in keyof ${topic}Workspaces]: ReturnType<${topic}Workspaces[K]["lookup"]> };
export function review${topic}(workspaces: ${topic}Workspaces, id: string): ${topic}Drafts {
  return {
${models.map(name => `    ${name.toLowerCase()}: workspaces.${name.toLowerCase()}.lookup(id),`).join('\n')}
  };
}
`;
      }
      put(`${dir}/${slug}.ts`, source);
      exports.push(`export * from "./${slug}";`);
    }
    put(`${dir}/index.ts`, exports.join('\n') + '\n');
    app.push(`import { defaultPolicy as ${domain}Policy } from "@domain/${domain}";`);
  }
  const limitsList = domains.slice(0, settings.domains).map(([domain]) => `  ${domain}Policy.maximum,`);
  put('packages/app/src/main.ts', `${app.join('\n')}

export const limits: number[] = [
${limitsList.join('\n')}
];
export function attach(source: Browser.CanvasLoadSource, handler: Browser.CanvasLoadListener): Browser.Subscription {
  return source.add(handler);
}
`);
  const manifest = { generator, settings, files, lines, declarationLines, bytes, sha256: digestCorpus() };
  writeFileSync(join(corpus, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

export function ensureCorpus() {
  const path = join(corpus, 'manifest.json');
  if (existsSync(path) && existsSync(join(corpus, 'tsconfig.json'))) {
    const manifest = JSON.parse(readFileSync(path, 'utf8'));
    if (manifest.generator === generator && JSON.stringify(manifest.settings) === JSON.stringify(defaults)
        && manifest.sha256 === digestCorpus()) return manifest;
  }
  return generate();
}

if (resolve(process.argv[1]) === sourcePath) {
  const settings = { ...defaults };
  for (const arg of process.argv.slice(2)) {
    const [, key, value] = /^--(\w+)=(\d+)$/.exec(arg) ?? [];
    if (!Object.hasOwn(settings, key)) throw new Error(`Unknown generator option: ${arg}`);
    settings[key] = Number(value);
  }
  console.log(generate(settings));
}
