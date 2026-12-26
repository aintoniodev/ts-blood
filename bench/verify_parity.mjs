import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { command, compilers, root } from './tools.mjs';

const suite = 'tests/conformance';
const manifest = JSON.parse(readFileSync(join(root, suite, 'cases.json'), 'utf8'));
const tools = compilers();
const discovered = readdirSync(join(root, suite), { withFileTypes: true })
  .filter(e => e.isDirectory() || /\.tsx?$/.test(e.name)).map(e => e.name).sort();
assert.deepEqual(discovered, Object.keys(manifest).sort(), 'Every conformance case must be in cases.json');
assert(discovered.length, 'Empty conformance suite');
const selected = discovered.filter(name => !process.argv[2] || name.includes(process.argv[2]));
assert(selected.length, 'No matching cases');
const numeric = (a, b) => a - b;
let passed = 0;
let negative = 0;
let diagnostics = 0;
console.log(tools.map(t => t.version).join(' | '));

for (const name of selected) {
  const expected = [...manifest[name]].sort(numeric);
  const target = join(suite, name);
  const input = /\.tsx?$/.test(name) ? [target] : ['-p', join(target, 'tsconfig.json')];
  const args = ['--pretty', 'false', '--noEmit', '--strict', ...input];
  const records = tools.map(({ name: compiler, bin }) => {
    const { status, output } = command(bin, args);
    const codes = [...output.matchAll(/\berror TS(\d+):/g)].map(m => Number(m[1])).sort(numeric);
    const ok = status === 0;
    // A crash, unparseable error, missing diagnostic, extra error, or
    // different multiplicity must not count as a matching rejection.
    const match = ok === !expected.length && (ok || status === 1 || status === 2) &&
      JSON.stringify(codes) === JSON.stringify(expected) && (!ok || !output.trim());
    return { compiler, match, status, codes, output };
  });
  if (expected.length) negative++;
  diagnostics += expected.length;
  if (records.every(r => r.match)) {
    passed++;
    if (process.env.VERBOSE) console.log(`PASS ${name} ${expected.join(', ')}`);
  } else {
    console.error(`FAIL ${name} (expected [${expected}])`);
    for (const r of records) {
      console.error(`  ${r.compiler} exit ${r.status} [${r.codes}]`);
      if (!r.match) console.error(r.output.trim().slice(0, 2500));
    }
  }
}

console.log(`${passed}/${selected.length} cases agree on acceptance and diagnostic code multisets (${selected.length - negative} valid, ${negative} negative, ${diagnostics} diagnostics).`);
if (passed !== selected.length) process.exitCode = 1;
