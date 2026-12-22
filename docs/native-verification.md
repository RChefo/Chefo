# Chefo 1.5 native service verification

This is a prerelease engineering report. The [component audit](rust-services.md) explains integration decisions, alternatives and controls. The [measurement tables](benchmarks/1.5/native/README.md) include first calls, steady-state time, peak RSS, CPU and individual samples.

## How much code runs in Rust

The repository wraps Theia and its ecosystem through dependencies. A percentage of source lines cannot measure how many user-visible features, CPU cycles or bytes of installed software were migrated. This inventory counts Chefo's checked-in nonblank physical lines, including comments, across rs, ts, tsx, js, jsx, cjs and mjs. Running `node tests/source-share.cjs` reads each exact tag without rebuilding. Dependencies, generated bundles, CSS, licenses, assets, shell scripts and data are excluded. The product subset covers applications, theia-extensions, rust and tools. The runtime estimate also excludes build.rs, esbuild.mjs and the two build adapters.

| Tag | Runtime Rust / total | Runtime share | Product including builds | All counted files including tests |
| --- | ---: | ---: | ---: | ---: |
| 1.5.0-beta.4 | 322 / 3,685 | 8.74% | 8.36% | 3.68% |
| 1.5.0-beta.5 | 322 / 3,774 | 8.53% | 8.17% | 3.59% |
| 1.5.0-beta.6 | 581 / 4,140 | 14.03% | 13.49% | 6.10% |
| 1.5.0-beta.7 | 691 / 4,304 | 16.06% | 15.44% | 7.04% |

The increase since the previously published beta 4 is 369 runtime Rust lines and 7.32 percentage points. JS and TS runtime lines also increased, from 3,363 to 3,613. The additional code includes integration and recovery paths. Several operations already used Rust compiled to WebAssembly or a separate process. The main savings there come from moving less data or avoiding process startup.

## Reproducible workloads

The final service runs use the beta 7 implementation on [Windows x64](https://github.com/RChefo/Chefo/actions/runs/51085789593), [Intel Mac](https://github.com/RChefo/Chefo/actions/runs/51085797512) and [Apple Silicon](https://github.com/RChefo/Chefo/actions/runs/51085780978). GitHub reported insufficient macOS 15 ARM capacity on a previous attempt. Apple Silicon service measurements use macOS 26. The [earlier three-platform comparison](https://github.com/RChefo/Chefo/actions/runs/51078497289) used macOS 15 and predates the new history matcher and pruning changes. Compare implementations inside one run on one machine.

| Warm processing time reduction | Windows x64 | Apple Silicon | Intel Mac |
| --- | ---: | ---: | ---: |
| Directory vs original provider | 98.7% | 95.8% | 97.2% |
| History scan vs separate worker | 60.5% | 58.0% | 72.0% |
| Revision discovery vs general glob | 49.5% | 62.1% | 61.9% |
| Original snapshot check vs general glob | 97.7% | 98.4% | 98.0% |
| Pruning vs portable path | 44.9% | 55.2% | 70.1% |
| Git count vs Wasm | 69.8% | 69.9% | 72.4% |
| Search candidate filtering vs Wasm | 65.1% | 71.7% | 50.2% |

Windows Node controls for plain directory entries and fixed-pattern discovery beat Rust by 0.23 and 0.34 ms respectively. The directory control omits link and reparse handling. The revision control assumes one hardcoded name and extension. These comparisons rule out attributing all the gains to the programming language. Removing redundant work and unnecessary process boundaries accounts for much of the improvement.

- Local listings enumerate 4,096 regular files. The Node Dirent control maps type and name without emulating the full link and reparse-point policy. Real provider tests separately exercise symbolic links, junctions, dangling targets, path changes and Unicode.
- History scans check 2,048 entries. Discovery matches 128 revisions among 4,096 entries. Original-snapshot detection can stop at the first match. Pruning processes 512 expired synthetic snapshots and checks the folder afterward. The portable and native pruning cases use the same native discovery.
- Git Graph counts 50,000 status records. Quick Open filters 64 stream chunks with one surviving row per chunk. These measurements isolate processing after Git and ripgrep produce bytes. Neither includes command startup.
- Theme staging creates a private copy of the pinned Material extension in a new directory every time. Only the first use in a profile needs it. The Node control uses the previous six-worker copy. The Rust task starts up to four temporary copy threads.
- Each service comparison uses five fresh processes per variant. Successive rounds rotate the order. CPU granularity can give a zero reading for short operations, particularly on Windows. Child CPU for the old history helper is excluded. Synthetic peaks cannot be extrapolated to Electron RSS.

## Failures and investigation

The prior [beta 5 run](https://github.com/RChefo/Chefo/actions/runs/50909992819) failed while Git Graph was still loading on Intel. The UI assertion now waits for both the expected branch and the actual commit subject. The [beta 6 build](https://github.com/RChefo/Chefo/actions/runs/51080315172) saw both after 257 ms on Intel and 30 ms on Apple Silicon after starting the check. Both installed Mac tests also completed their ten-language samples and rendered and refreshed the preview. The Windows package ran 56 tests with zero failures, including the two package assertions that could not run against a stale local output directory.

On this Windows PC, two synthetic 1,024-revision cleanup runs with installed beta 4 stopped on EBUSY at different files. The precise holder of the open handle was not established. Three runs using the replacement adapter and native module inside the same installed host finished in 2,023, 2,008 and 2,188 ms. These are hybrid diagnostic runs. An independent test simulates a replacement during retry and checks that a newer revision survives. Another checks missing files, directories, links and unrelated files.

The local installed beta 4 editor ran for 610.5 seconds in an isolated profile with 99 editor opens, 12 disk-confirmed saves, no page errors and no external hosts observed by the renderer request listener. That listener does not monitor other processes. One shorter run timed out waiting for a CSS match and required closing its remaining test process. The harness now drains child output and the repeat passed. This does not identify the cause of the earlier Windows latency outlier. The [initial hosted baseline](https://github.com/RChefo/Chefo/actions/runs/51081578853) completed the large-workspace workload on Windows and Intel. Windows finished 29 editor opens and three saves. Intel displayed a save confirmation after a successful disk write. The updated test waits for the dirty marker to clear before closing a tab. GitHub reported insufficient hosted Apple Silicon capacity on that baseline attempt.

The [Windows theme repeat](https://github.com/RChefo/Chefo/actions/runs/51087170189) used [15 fresh pairs](benchmarks/1.5/native/repeat-theme-win32-x64.json). First-use medians were 516 ms for Node and 727 ms for Rust. Within each pair Rust finished first eight times and the median paired difference was −21 ms. The two summaries differ because first calls varied widely. Repeated-copy medians were 641 and 632 ms. Per-process peak RSS fell from 52.5 to 35.8 MiB, and median CPU per repeated copy fell from 555 to 423 ms. There is no reliable Windows first-use speedup in these samples.
