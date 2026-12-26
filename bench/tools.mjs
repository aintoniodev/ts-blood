import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const corpus = join(root, 'bench/.corpus');

export function command(bin, args, options = {}) {
  const result = spawnSync(bin, args, {
    cwd: root, encoding: 'utf8', timeout: 120_000, maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: '1', LC_ALL: 'C' }, ...options,
  });
  if (result.error || result.signal || result.status == null) {
    throw new Error(`${bin} ${args.join(' ')}: ${result.error ?? result.signal}`);
  }
  return { status: result.status, stdout: result.stdout, stderr: result.stderr,
    output: result.stdout + result.stderr };
}

export function compilers() {
  const tools = [
    { name: 'ts-blood', bin: process.env.TS_BLOOD ?? join(root, 'target/ts-blood'), match: /^ts-blood / },
    { name: 'tsc', bin: process.env.TSC ?? join(root, 'node_modules/.bin/tsc'), match: /^Version 7\.1\.2$/ },
    { name: 'tsrs', bin: process.env.TSRS ?? join(root, 'node_modules/.bin/tsrs'), match: /\(tsrs 7\.1\.0[,)]/ },
  ];
  return tools.map(({ name, bin, match }) => {
    if (!existsSync(bin)) throw new Error(`Missing ${bin}. Build ts-blood and run npm ci first.`);
    const { status, output } = command(bin, ['--version']);
    const version = output.trim();
    if (status !== 0 || !match.test(version)) throw new Error(`Unexpected ${name} version: ${version}`);
    return { name, bin, version };
  });
}
