# ts-blood

A TypeScript compiler and parallel structural type checker written in
[Blood](https://github.com/anomalyco/blood). Its phase boundaries follow
[tsrs](https://github.com/oxc-project/tsrs); [ts-rattle](https://github.com/pingdotgg/ts-rattle)
is a second architectural reference. The compiler does not start Node, call
another TypeScript compiler or read precomputed diagnostics.

This is a **partial implementation**, not a drop-in replacement for TypeScript 7.
The tests measure a defined subset of the language, not the upstream test suite.

The [original single-threaded baseline](bench/baseline/README.md) at `67f3e29`
predates the optimizations on `main`. Its five-round measurements, phase
timings, allocation profile and reproduction steps are archived separately.

## Build and run

Use Blood **0.0.19** and its native toolchain. The compiler has no package
dependencies beyond Blood's standard library.

```sh
mkdir -p target
blood check
blood test
blood lint
blood build --release -o target/ts-blood

target/ts-blood --version
target/ts-blood --noEmit --strict tests/conformance/generics.ts
target/ts-blood -p tests/conformance/project-valid --noEmit --diagnostics
target/ts-blood -p tests/emit
```

The last example writes ES modules
under `target/emit-test/`. Omit `--noEmit` to erase TypeScript syntax; a
`noEmit: true` configuration can be overridden with `--noEmit false`.

```text
ts-blood [file.ts ... | -p <directory-or-tsconfig.json>]
  --strict [true|false]       --skipLibCheck [true|false]
  --noEmit [true|false]       --diagnostics
  --rootDir <dir>             --outDir <dir>
  --target <edition>          --lib <name,name...>
  --noLib [true|false]        --typeRoots <dir,dir...>
  --noUnusedLocals            --noUnusedParameters
  --experimentalDecorators    --noCheck
  --singleThreaded            --checkers <positive integer>     --fast
  --listFilesOnly             --ignoreConfig
  --version                   --help
```

With no file arguments the CLI looks for `tsconfig.json` in the working
directory. Project mode understands JSON with comments and trailing commas,
`files`, `include`, `exclude`, `strict`, `skipLibCheck`, `noEmit`, `baseUrl`,
`paths`, `rootDir`, `outDir`, `target`, `module`, `moduleResolution`,
`customConditions`, `types`, `typeRoots`, `resolveJsonModule`, `allowJs`,
`checkJs`, `jsx`, `jsxFactory`, `jsxFragmentFactory`, `reactNamespace`, `lib`, `noLib`,
`noUnusedLocals`, `noUnusedParameters`, `noImplicitThis`, `allowUnreachableCode`,
`experimentalDecorators`, `noUncheckedSideEffectImports` and `noCheck`. `module` is
`esnext` unless given, so `export =` and `import x = require()` need another one;
`moduleResolution` `node16` or `nodenext` needs a Node.js `module`. `extends` takes a
path, a package or an array of them; inherited paths stay relative to the file that sets them. `target` picks the default
library; the emitter preserves modern JS and ES modules rather than downlevelling them.

Imports resolve as in `bundler`, `node16` and `nodenext`: relative files with
extension substitution, `paths`, `#imports`, a package's own name, and
`node_modules` up the tree with `exports` conditions and patterns, `typesVersions`,
`types`, `typings`, `main` and `@types`. `/// <reference>` directives and `types`
packages join the program. `--listFilesOnly` prints the resulting files and stops.

### Standard library

The declarations of the language and its host come from the `lib.*.d.ts` files of
a TypeScript installation. ts-blood looks in `TS_BLOOD_LIB_DIR`, then in
`node_modules` from the project's directory up, then in `node_modules` from its own
binary's directory up. `lib` entries are matched whatever their case; without any,
`target` picks the same default as `tsc`. `/// <reference lib>` directives are
followed, each file once. Library files load and bind with the project's own, and
their statements are never checked, not even with `--skipLibCheck false`: a
declaration is resolved when a source file refers to it.

Where no installation is found, a small built-in library (`src/prelude.blood`)
covers common names only, so set `TS_BLOOD_LIB_DIR` to check real projects.
`--noLib` turns both off.

Syntax and configuration errors stop the compiler before checking. Binding
errors, such as duplicate declarations, do not.

Files are read, scanned, parsed and bound in parallel on every core, and **checked in
parallel** by independent checkers. Emission uses one thread. By
default checking uses one worker per four files, up to the available cores.
`--fast` drops the per-file limit, `--checkers N` caps loading, binding and checking at `N`
threads, and `--singleThreaded` (or `--checkers 1`) uses one thread throughout and
wins over the other two. Diagnostics and exit status are the same in every mode.

Diagnostics use one-based line and UTF-16 column numbers. An error produces a
nonzero exit status, for example:

```text
tests/conformance/assignment.ts(1,14): error TS2322: Type 'string' is not assignable to type 'number'.
```

## Compiler pipeline

| Stage | Implementation |
| --- | --- |
| Scan | `src/scanner.blood` owns token text, tracks byte spans and UTF-16 positions, and resumes templates or JSX after embedded expressions. |
| Parse | `src/ast.blood`, `src/parser.blood`, `src/declarations.blood`, `src/modules.blood`, `src/expression_parser.blood`, `src/type_parser.blood` and `src/lookahead.blood` build an ordered tree with recursive descent, expression precedence and recovery. |
| Load and resolve | `src/project.blood`, `src/libs.blood`, `src/resolution.blood` and `src/driver.blood` read configurations, enumerate project inputs, resolve specifiers, load imports outside the root set, and record file-to-file dependency edges. Each wave of newly found files loads in parallel and is linked in path order, so file order and diagnostics match a serial load. |
| Bind | `src/binder.blood` records lexical scopes, declaration paths, merged declarations, exports and flow markers. `src/aliases.blood` follows imports, `import =`, `export =` and ambient modules to what they name. Files bind independently and merge in file order; a file whose globals clash with an earlier file, or reopen its namespace, is bound again at its turn. Scopes with more than 16 names get a hash index; export tables and import origins are resolved once, before checking. |
| Check | `src/sharding.blood` splits the files by directory and size among independent checkers and merges their diagnostics in file order. `src/checker.blood`, `src/statements.blood`, `src/expressions.blood`, `src/values.blood`, `src/functions.blood`, `src/flow.blood` and `src/jsx.blood` check declarations, calls, contextual expressions and narrowed branches. |
| Types | `src/type_pool.blood`, `src/type_cache.blood`, `src/types.blood`, `src/relations.blood`, `src/members.blood`, `src/inference.blood`, `src/type_resolution.blood`, `src/type_checks.blood` and `src/type_operators.blood` implement structural relations, generic substitutions, literal/union/intersection types, tuples, mapped and conditional types, indexed access and utility types. |
| Report and emit | `src/diagnostics.blood` formats diagnostics. `src/emitter.blood` applies source edits, removes type-only bindings, and lowers runtime enums, namespaces and constructor parameter properties. |

Types live in a flat, append-only pool owned by each checker. They refer to each
other through 4-byte `TyId` handles and share interned names, and identical types
get one handle. Structural relations, module-level symbol types and generic
instantiations are cached by handle; a type whose resolution depended on an
active cycle, flow state, a receiver or an error is resolved again.

Recursion always ends. A pair met again while it is being compared counts as
related, and a declaration nested in itself three times on both sides is taken to
go on forever. Budgets bound the rest: resolution depth and work (TS2589), union
and template size (TS2590) and the pairs one comparison may visit (TS2859).

Type arguments compare by measured or declared (`in`, `out`) variance. Checkers share only the read-only program, so nothing
in a pool needs a lock and each shard resolves the types it needs itself. There
are about four shards per worker: directories stay together so a shard's caches
stay warm, and fast cores can still take extra work.

Declaration files are always scanned, parsed and bound. With `--skipLibCheck` the
checker does not visit them: it resolves a declaration when source code refers to
it, and does not report semantic errors located in a `.d.ts`. Syntax errors there
are still reported.

The process exits without freeing the program, once all output has been written.

## Verification

Node.js 24 and npm are used **only for testing and benchmarking**. The lockfile
pins `typescript@7.1.2` and `tsrs@7.1.0`. Each tool's version and exit status
are checked. To use existing installations, set `TSC`, `TSRS` and/or `TS_BLOOD`
to their executable paths.

```sh
npm ci --ignore-scripts
node bench/verify_parity.mjs
node bench/verify_emit.mjs
```

The parity runner compares acceptance and the **multiset of diagnostic codes**
for each case against both references and a checked-in expectation in
`tests/conformance/cases.json`. A crash, extra error, missing error or duplicate
code with the wrong count fails the run. Pass a filename substring to select
cases; use `VERBOSE=1` to list passes. Blood tests also check diagnostic messages
and positions. The emission smoke test first verifies `--noEmit`, then builds
and executes a multi-file ES module program under Node.

## Benchmark

```sh
node bench/generate_corpus.mjs   # optional; run.mjs creates it when absent
node bench/run.mjs              # one warmup, five measured rounds
node bench/run.mjs --rounds=9 --warmup=2 --out=target/local.json
blood profile --bin target/ts-blood --alloc --runs 1 --warmup 0 --limit 24 -- --noEmit -p bench/.corpus
```

The deterministic project is generated into ignored `bench/.corpus/`. It has
ten business domains, common contracts and runtime helpers, cross-package
imports, re-export barrels, and typed browser, runtime and UI declaration
libraries. The workload includes validation, revisioned updates, discriminated
events, generic stores, mapped schemas, indexed lookups, and conditional
return types. The harness verifies a content digest before timing.

Each round rotates the order of `ts-blood --diagnostics`, `tsc`, `tsrs` and
`tsrs --fast`. All commands use `--noEmit -p bench/.corpus/tsconfig.json`.
Wall time includes process startup and the npm launchers. Peak RSS is the
maximum reported by `/usr/bin/time -l` on macOS or GNU `time` on Linux, not
cumulative allocation traffic. Throughput uses the same generated input counts
for every tool and excludes compiler-supplied libraries, which every tool loads.
`lib_files` and `lib_lines` in `--diagnostics` say how many ts-blood loaded.

The ignored `bench/results/latest.json` contains every sample, median,
nearest-rank p95, throughput, compiler versions, machine details, binary and
corpus digests, revision, and per-phase medians. A failed compilation aborts
the run. Each phase is measured independently, so the medians need not sum to
the median total. `lines` in compiler diagnostics counts the final empty line
after a trailing newline; the generator counts physical LOC. `types` counts
type/expression evaluations, **not** distinct interned types. It and the other
checker counters are sums over the shards, so they vary slightly with the number
of workers. `check_ms` is wall time. `io_ms`, `scan_ms`
and `parse_ms` split the wall time of parallel loading in proportion to the time
spent in each phase across all threads.

## Compatibility boundaries

The compiler targets the features covered by the included fixtures. On real
projects it still reports errors `tsc` does not. It does not implement project references,
incremental/watch mode, declaration generation, source maps,
decorator emit, or JSX-to-JavaScript lowering. Decorators are parsed and their
expressions checked, but not their signatures. JavaScript files are parsed, and
checked only with `checkJs` or `// @ts-check`; JSDoc types are ignored.
JSX is preserved in `.jsx` output. Advanced inference, contextual typing,
recursive types, flow analysis and error recovery can differ from `tsc`;
diagnostic wording and positions are not compared byte-for-byte by the parity
runner. Benchmark results describe this workload and feature set only.
