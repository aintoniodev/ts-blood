import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { command, root } from './tools.mjs';

const bin = process.env.TS_BLOOD ?? join(root, 'target/ts-blood');
const out = join(root, 'target/emit-test');
const input = ['-p', 'tests/emit/tsconfig.json'];
rmSync(out, { recursive: true, force: true });
const check = command(bin, [...input, '--noEmit']);
assert.equal(check.status, 0, check.output);
assert(!existsSync(out), '--noEmit created an output directory');

const build = command(bin, input);
assert.equal(build.status, 0, build.output);
const js = readFileSync(join(out, 'index.js'), 'utf8');
assert(!/\b(?:Box|Id|interface|satisfies|namespace|enum)\b/.test(js), 'Leaked TypeScript syntax or imports');
const execution = command(process.execPath, [join(out, 'index.js')]);
assert.equal(execution.status, 0, execution.output);
assert.deepEqual(JSON.parse(execution.stdout), { label: 'type: { should: survive }:10', mask: 3 });
console.log('PASS --noEmit, type-only bindings, runtime enums/namespaces and executed multi-file ES modules');
