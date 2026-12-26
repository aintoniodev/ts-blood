# Single-threaded baseline · 67f3e29

[Commit `67f3e29`](https://github.com/aintoniodev/ts-blood/commit/67f3e297f4c9d2baab5f53197bcc7ab23f98f0d6)
is the original Blood implementation, **before** the performance changes on
`main`. Its scanner owns each token's text. The parser builds an owned tree,
the binder looks up symbols linearly, and a single checker recursively builds
structural types without an interned type pool or relation cache. All declaration
files are visited, even when `--skipLibCheck` suppresses their errors.
Passing `--singleThreaded` to a later build does **not** recreate this version.

## Reproduced from the committed source

[Raw samples and counters](67f3e29.json) · Apple M5, 10 cores, 16 GiB,
macOS arm64, Blood 0.0.19 (`--opt 3`), Node 24.21.0, tsc 7.1.2 and
tsrs 7.1.0. One warmup and five timed invocations per compiler, in rotating
order. All four commands exited successfully. Lower wall time and RSS are better.

| Compiler | Median ms | p95 ms | Peak MiB | Files/s | LOC/s |
| --- | ---: | ---: | ---: | ---: | ---: |
| ts-blood | 3685.002 | 4642.366 | 482.77 | 72.5 | 47043 |
| tsc | 821.643 | 904.576 | 337.64 | 325.0 | 210982 |
| tsrs | 425.181 | 480.342 | 153.41 | 628.0 | 407713 |
| tsrs `--fast` | 291.714 | 354.684 | 162.00 | 915.3 | 594253 |

The deterministic project contains **267 files and 173,352 physical lines**,
including 9,738 lines of ambient declarations. All four tools saw the same
project. The references additionally loaded their standard libraries (330 files
in their diagnostics); ts-blood models common built-ins directly. This measures
a generated workload, not equivalent language coverage or production speed.

The compiler passed `blood check`, all **41 Blood tests**, and `blood lint`
with zero findings. The differential suite matched **104/104** cases: 37
valid and 67 negative, with 87 diagnostics. The comparison checks exit outcome
and code multiplicity, not every message or position. The emit smoke test ran
the generated ES modules in Node. These results do not imply parity on the
upstream TypeScript suite.

## Original run and timing variability

The [initial run](pre-commit.json) started at 10:04:52 UTC on 2026-12-26,
before the 10:05:22 UTC baseline commit. Its unmodified metadata therefore
says `5a0d010` and `dirty: true`. The table above is a separate clean build of
`67f3e29`, not a relabelled copy of that first run. Both have the same corpus
digest and all the same ts-blood counters.

| Compiler | Median ms | p95 ms | Peak MiB | Files/s | LOC/s |
| --- | ---: | ---: | ---: | ---: | ---: |
| ts-blood | 2042.476 | 2345.842 | 485.20 | 130.7 | 84873 |
| tsc | 556.974 | 675.119 | 340.48 | 479.4 | 311239 |
| tsrs | 200.791 | 523.842 | 153.30 | 1329.7 | 863347 |
| tsrs `--fast` | 168.342 | 322.709 | 161.19 | 1586.1 | 1029763 |

The machine was busy during both runs: one-minute load averages at the start
were 36.2 and 51.9 respectively. Both ts-blood medians landed within the
1.5–4 s target, but the spread is considerable. With five samples, nearest-rank
p95 is the slowest sample. Do not infer a regression or speedup by comparing
measurements taken at different times. Re-run both revisions on the same host
under similar load, ideally interleaved, and compare the corpus digest.

**ts-blood phase medians (ms)**

| Run | I/O | Scan | Parse | Bind | Resolve | Check | Emit | Internal total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Clean commit | 14.307 | 73.501 | 151.634 | 266.582 | 4.928 | 2876.675 | 0.000 | 3570.582 |
| Pre-commit | 17.609 | 49.653 | 99.028 | 150.728 | 4.788 | 1475.451 | 0.000 | 1933.120 |

Phase medians are independent and need not sum to the median total. Process
wall time also includes startup, teardown and the timing wrapper. Peak MiB
is the largest individual maximum RSS, not cumulative allocated bytes.

## What the baseline profile suggests

In the clean build, checking took about 81% of internal time by the ratio of
medians. A separate [Blood allocation profile](allocations.txt) reported 8.16 million allocations,
5.00 million buffer copies and 5,689.9 MiB of cumulative allocation traffic.
The following ranking estimates impact **on this baseline**, not additional gains
on today's `main`. Several changes have since landed. The effects overlap.

1. **Share type structures instead of cloning whole trees.** Checking alone
   recorded 7,298,498 allocations and 4,921,225 copies. `Ty.put` accounted for
   674.8 MiB of allocation traffic.
2. **Check independent file groups concurrently.** One worker handled all 267
   files; checking alone took 2876.675 ms. Merge diagnostics in source order.
3. **Reuse generic instantiations and signatures.** There were 274,724
   instantiation attempts. The two main signature allocation sites accounted
   for 192.6 MiB together. Exclude flow- and cycle-dependent results.
4. **Cache indexed access, key sets and mapped shapes.** The checker evaluated
   364,301 indexed accesses, 46,085 key queries and 39,364 mapped types.
5. **Index large scopes and bind files independently.** Binding 83,400 symbols
   took 266.582 ms. Preserve script globals and declaration merging across files.
6. **Pre-size AST lists and parallelize parsing.** `Node.add` accounted for
   626,246 allocations and 322.3 MiB of traffic across 911,733 AST nodes.
7. **Store token spans and scan contiguous byte runs.** Scanner token buffers
   accounted for 252.5 MiB. Keep UTF-16 diagnostic columns and JSX/template
   state correct when accelerating the ASCII path.

## Reproduce

From the repository root, use a separate copy to avoid changing your branch.
Use a fresh destination and run the pinned toolchain described above.

```sh
git clone --no-hardlinks . target/replay-67f3e29
cd target/replay-67f3e29
git switch --detach 67f3e297f4c9d2baab5f53197bcc7ab23f98f0d6
mkdir -p target
npm ci --ignore-scripts
blood check && blood test && blood lint
blood build --opt 3 -o target/ts-blood
node bench/verify_parity.mjs
node bench/verify_emit.mjs
node bench/run.mjs
blood profile --bin target/ts-blood --alloc --runs 1 --warmup 0 --limit 24 -- --noEmit -p bench/.corpus
```

The runner writes `bench/results/latest.json` in the copy. Look for corpus
SHA-256 `71d24e9f8c839fe9e1c06294f420c2906a78fce56fe3262ddd9730a9f11ecda3`.
