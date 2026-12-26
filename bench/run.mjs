import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, loadavg, release, totalmem } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { ensureCorpus } from './generate_corpus.mjs';
import { command, compilers, corpus, root } from './tools.mjs';

const settings = { rounds: 5, warmup: 1, out: join(root, 'bench/results/latest.json') };
for (const arg of process.argv.slice(2)) {
  const [, key, value] = /^--(rounds|warmup|out)=(.+)$/.exec(arg) ?? [];
  if (!key) throw new Error('Usage: node bench/run.mjs [--rounds=5] [--warmup=1] [--out=path.json]');
  if (key === 'out') settings.out = resolve(value);
  else if (/^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && (key === 'warmup' || Number(value) > 0)) {
    settings[key] = Number(value);
  } else throw new Error(`Invalid value for ${key}: ${value}`);
}

const { rounds, warmup } = settings;
const manifest = ensureCorpus();
const [blood, tsc, tsrs] = compilers();
const input = relative(root, join(corpus, 'tsconfig.json'));
const commands = [
  { ...blood, flags: ['--diagnostics'] }, { ...tsc, flags: [] },
  { ...tsrs, flags: [] }, { ...tsrs, name: 'tsrs --fast', flags: ['--fast'] },
].map(({ name, bin, version, flags }) => ({
  name, bin, version, args: ['--noEmit', ...flags, '-p', input], samples: [],
}));

const mac = process.platform === 'darwin';
if (!mac && process.platform !== 'linux') throw new Error('Peak RSS measurement requires macOS or GNU /usr/bin/time.');
const phases = ['io_ms', 'scan_ms', 'parse_ms', 'bind_ms', 'resolve_ms', 'check_ms', 'emit_ms', 'total_ms'];
const counters = [
  'files', 'lines', 'nodes', 'symbols', 'types', 'instantiations', 'mapped_types',
  'indexed_accesses', 'key_queries', 'check_allocations', 'check_allocated_bytes', 'check_copies',
];
const getMetrics = stdout => Object.fromEntries([...stdout.matchAll(/^(\w+):\s+([\d.]+)\s*$/gm)].map(([, k, v]) => [k, Number(v)]));

function run(tool) {
  const args = mac ? ['-l'] : ['-f', 'peak_kib=%M'];
  const start = process.hrtime.bigint();
  const result = command('/usr/bin/time', [...args, tool.bin, ...tool.args]);
  const wall_ms = Number(process.hrtime.bigint() - start) / 1e6;
  if (result.status !== 0 || /\berror TS\d+/.test(result.output)) {
    throw new Error(`${tool.name} failed (${result.status}):\n${result.output.slice(0, 4000)}`);
  }
  const match = (mac ? /(\d+)\s+maximum resident set size/ : /peak_kib=(\d+)/).exec(result.stderr);
  if (!match || !Number(match[1])) throw new Error(`No peak RSS from /usr/bin/time: ${result.stderr}`);
  const peak_rss_bytes = Number(match[1]) * (mac ? 1 : 1024);
  const sample = { wall_ms, peak_rss_bytes };
  if (mac) {
    const cpu = /([\d.]+) user\s+([\d.]+) sys/.exec(result.stderr);
    if (cpu) sample.cpu_ms = (Number(cpu[1]) + Number(cpu[2])) * 1000;
  }
  if (tool.name === 'ts-blood') {
    sample.metrics = getMetrics(result.stdout);
    for (const k of [...phases, ...counters]) {
      if (!Number.isFinite(sample.metrics[k])) throw new Error(`Missing ${k}: ${result.stdout}`);
    }
    if (sample.metrics.files !== manifest.files || sample.metrics.lines !== manifest.lines + manifest.files ||
        !sample.metrics.types || !sample.metrics.check_ms) {
      throw new Error(`Incomplete check: ${JSON.stringify(sample.metrics)}`);
    }
  }
  return sample;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const i = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[i] : (sorted[i - 1] + sorted[i]) / 2;
}

function summary({ name, version, args, samples }) {
  const wall = samples.map(s => s.wall_ms).sort((a, b) => a - b);
  const median_ms = median(wall);
  const data = {
    name, version, args, median_ms, p95_ms: wall[Math.ceil(0.95 * wall.length) - 1],
    peak_rss_bytes: Math.max(...samples.map(s => s.peak_rss_bytes)),
    files_per_sec: manifest.files * 1000 / median_ms,
    loc_per_sec: manifest.lines * 1000 / median_ms,
  };
  if (samples[0].metrics) {
    data.phase_medians = Object.fromEntries(phases.map(key => [key, median(samples.map(s => s.metrics[key]))]));
    data.counts = Object.fromEntries(counters.map(key => [key, samples[0].metrics[key]]));
    for (const sample of samples) {
      if (['files', 'lines', 'nodes', 'symbols'].some(key => sample.metrics[key] !== data.counts[key])) {
        throw new Error('Input or syntax counts changed across benchmark rounds');
      }
    }
  }
  return { ...data, samples };
}

const start = new Date().toISOString();
const loadAtStart = loadavg();
console.log(`${manifest.files} files, ${manifest.lines} LOC, ${manifest.declarationLines} declaration LOC (SHA-256 ${manifest.sha256})`);
for (let round = -warmup; round < rounds; round++) {
  // Rotate order to spread cache/temperature bias evenly across the tools.
  const shift = (round + warmup) % commands.length;
  const order = [...commands.slice(shift), ...commands.slice(0, shift)];
  const labels = [];
  for (const tool of order) {
    const sample = run(tool);
    if (round >= 0) tool.samples.push(sample);
    labels.push(`${tool.name}: ${sample.wall_ms.toFixed(1)} ms`);
  }
  console.log(`${round < 0 ? 'warmup' : 'round ' + (round + 1)} | ${labels.join(' | ')}`);
}
const results = commands.map(summary);
const report = {
  schema: 1, start, rounds, warmup, corpus: manifest,
  host: { platform: process.platform, arch: process.arch, release: release(), cpu: cpus()[0].model,
    cores: cpus().length, memory_bytes: totalmem(), node: process.version, loadAtStart, loadAtEnd: loadavg() },
  revision: command('git', ['rev-parse', 'HEAD']).stdout.trim(),
  dirty: Boolean(command('git', ['status', '--porcelain', '--', 'src', 'package.blood', 'bench']).stdout),
  binary_sha256: createHash('sha256').update(readFileSync(blood.bin)).digest('hex'),
  results,
};
mkdirSync(dirname(settings.out), { recursive: true });
writeFileSync(settings.out, JSON.stringify(report, null, 2) + '\n');
console.table(results.map(r => ({
  compiler: r.name, median_ms: r.median_ms.toFixed(3), p95_ms: r.p95_ms.toFixed(3),
  peak_MiB: (r.peak_rss_bytes / 2 ** 20).toFixed(2), files_s: r.files_per_sec.toFixed(1),
  loc_s: Math.round(r.loc_per_sec),
})));
console.log('ts-blood phase medians:', results[0].phase_medians);
console.log('Wrote', relative(root, settings.out));
