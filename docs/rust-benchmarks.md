# Quick Open performance and compatibility

[Architecture and decisions](rust-architecture.md) · [Source under test](https://github.com/RChefo/Chefo/commit/be3e94a) · [Mac workflow](https://github.com/RChefo/Chefo/actions/runs/50847930284)

This experiment moves the first rejection of improbable file names into a Rust byte filter. Theia remains the authority for every returned match. All numbers below are measurements of specific scenarios. The 1.4.0 release installers are unchanged.

## Windows x64

Windows 11, Ryzen 7 5700X, Node 24.19.0, Theia 1.78.0, rg 15.0.0, Rust 1.94.1. Release Wasm size was 4,419 bytes with no imports and 1,179,648 bytes of initial linear memory. Compiled SHA-256 was `066b8e374aa52e8c8a10c3f79171a835417c8a3d9e944f58fead859c093b7a05`. The installed archive contained the exact module and rollback switch. Neither was present in the 1.4.0 control.

### Backend search

[Harness](../tests/search-bench.cjs) · [Theia source tree samples](benchmarks/search-windows-framework.json) · [Unpacked IDE samples](benchmarks/search-windows-large.json) · [Dependency tree samples](benchmarks/search-windows-deps.json)

| Tree and visible file count | Implementation | First miss, ms | 18 queries, ms | CPU, ms | Peak RSS, MiB |
| --- | --- | ---: | ---: | ---: | ---: |
| Theia (4,655) | Theia | 48.44 | 666.8 | 578 | 161.8 |
| Theia (4,655) | JS control | 37.33 | 583.1 | 313 | 134.2 |
| Theia (4,655) | Rust/Wasm | 38.79 | 576.02 | 187 | 128.4 |
| Unpacked IDE (19,302) | Theia | 133.33 | 1942.64 | 1954 | 256.3 |
| Unpacked IDE (19,302) | JS control | 62.58 | 1048.58 | 749 | 205.6 |
| Unpacked IDE (19,302) | Rust/Wasm | 64.88 | 1057.55 | 624 | 194.3 |
| Dependencies (38,043) | Theia | 192.36 | 2721.1 | 2719 | 224.7 |
| Dependencies (38,043) | JS control | 107.12 | 1512.69 | 813 | 154.4 |
| Dependencies (38,043) | Rust/Wasm | 106.48 | 1501.66 | 516 | 145.6 |

The Rust path reduced total elapsed time by 13.6%, 45.6%, 44.8% respectively. Much of the speedup comes from filtering early. Against the JS control, Rust's total times were within 2% on each tree. Its CPU time was 40.3%, 16.7%, 36.5% lower and measured peak RSS was lower in all three comparisons. Individual terms can be slower. In the dependency tree the common query `main` took 66.92 ms with Rust versus 60.06 ms for JS, and the single-character bypass took 14.37 ms versus 13.59 ms upstream.

Five fresh Node processes per implementation per tree, rotating order. The first no-match request includes first-use initialization. Each process then ran three cycles of six queries, including a miss, fuzzy abbreviation, filename, multi-word query, common stem and one-character bypass at the standard limit of 200. Each row reports medians across processes. The harness used the installed Theia code and real rg. The JS control uses an early subsequence check after decoding. The Rust stream stage runs before readline. These differ in both placement and language. All result counts agreed. Separate tests compare the actual URIs and validate exact-before-fuzzy priority.

Elapsed time includes waiting for rg. [Node process CPU](https://nodejs.org/api/process.html#processcpuusagepreviousvalue) is user plus kernel time of the parent only. Peak RSS is the process lifetime maximum, including module loading and first use. Neither metric includes child-process resource usage. The file counts reflect rg filters rather than total installed files. OS caches were not flushed.

### Desktop startup

[Desktop harness](../tests/search-desktop.cjs) · [Raw Windows measurements](benchmarks/search-desktop-win32-x64.json)

| Median across five fresh profiles | Packaged 1.4.0 | Installed candidate |
| --- | ---: | ---: |
| Welcome visible | 5,283 ms | 5,270 ms |
| Cumulative CPU of reporting Electron processes | 10.64 s | 10.45 s |
| Sum of working sets | 1,123.7 MiB | 1,140.3 MiB |
| First fuzzy picker result in small workspace | 63 ms | 60 ms |

Launch order alternated. CPU and working sets came from four Electron-reported processes 2.5 seconds after welcome, before the first search. Shared pages can be counted more than once. The baseline ran from the previous unpacked build and the candidate ran from the test installation. Startup and CPU ranges overlapped. Summed memory rose by 16.6 MiB at the median. The module instantiates lazily. These results do not establish a cause or an overall startup or memory improvement. The small-workspace timings include test-driver polling.

### Visible results in a 10,010-file workspace

The [installed application test](../tests/search-workspace.cjs) created 100 folders, 10,000 synthetic decoys and ten uniquely named files. It ran the same installed binary with the launch switch set to 1 or 0, using a separate profile each time. Mode order alternated over three pairs of launches. A renderer clock measured the input event to the first visible matching picker row. This includes the backend, RPC and UI update, excluding the display's physical refresh. Queries were sequential. The separate desktop test covers rapid replacement.

| Run and scope | Samples per mode | Median before / after, ms | 95th percentile before / after, ms | Maximum before / after, ms |
| --- | ---: | ---: | ---: | ---: |
| [Initial visible results](benchmarks/quick-open-win32-x64.json) | 30 | 67.4 / 47.35 | 124.9 / 94.0 | 153.9 / 2,165.5 |
| [Repeat visible results](benchmarks/quick-open-stress-win32-x64.json) | 150 | 59.25 / 41.6 | 100.7 / 80.6 | 148.4 / 120.3 |
| Same repeat, service round trip | 150 | 56.0 / 38.3 | 93.9 / 77.2 | 138.9 / 116.0 |

One initial accelerated lookup took **2,165.5 ms**. The outlier remains in the published sample. To investigate, the repeat timed the real service calls through the picker and matched each returned file with the displayed result. An initial attempt to record calls by replacing a method on Theia's dynamic RPC proxy produced no trace. The corrected test wraps the service reference at the call site within the disposable test session. Every expected query appeared exactly once per iteration with one result. The delay did not recur. Its cause remains unknown. The repeat's median improvement was 29.8%. No claim of a worst-case latency guarantee follows from this sample.

### Verification boundary

- 39 Node tests and 2 Rust tests passed, including the existing product suite. Rust formatting and Clippy checks passed. The differential test made 33,000 seeded comparisons against the original matcher and tested every split position on a mixed UTF-8/CRLF sample. Separate tests covered oversized chunks, repeated characters, invalid Wasm, the disable switch, concurrent roots, glob filters, gitignore, full URI equivalence, exact-first order, limits and cancellation.
- The NSIS test installed the candidate in per-user mode, verified shortcuts and launched the real installed application. [Payload integrity](benchmarks/installed-integrity.json) covered 40,313 files. The [desktop suite](../tests/desktop.cjs) passed themes, settings, AI configuration UI, extension discovery, Git change detection, content search, file picker, Monaco saving, terminal and a Node debug stop. The payload matched again after all tests. The uninstaller removed the executable, desktop and Start menu shortcuts and registration.
- The Material integration passed 13,403 association checks with 1,261 decoded images and no mismatches, including multi-root move, rename and extension changes. Discord offline privacy, preview, idle and restart checks passed with sharing off. Profile restoration, Project Manager, Git Graph and live preview refresh passed. No live Discord activity, AI-provider account, signing or upgrade was tested here.
- Installed smoke fixtures ran for JavaScript, TypeScript, Python, Go, Rust, C, HTML, JSON, CSS and Lua. Rust and HTML lacked code diagnostics in these samples. JSON lacked a matching suggestion. The fixture run does not establish full language support.
- The Windows and Intel builds used the source at be3e94a. The 5b8360c follow-up adds Rust library notices and CI runner choices without changing the runtime. These test installers were not published as a release.

## Local History control experiment

[Probe](../tests/history-bench.cjs) · [Samples](benchmarks/snapshot-win32-x64.json)

The probe reproduces the copy step of Local History 1.8.1 on generated files with five rotating fresh processes per strategy, seven copies per process. It checks byte equality after timing. Peak RSS covers the Node process. Synchronous time measures time until the call returns, before awaiting any promise. This omits the rest of a real save, including the extension's timeout, naming, cleanup and restore logic.

| 16 MiB file | Median copy, ms | Median longest synchronous call, ms | CPU per seven copies and deletes, ms | Peak RSS, MiB |
| --- | ---: | ---: | ---: | ---: |
| Existing buffered I/O pattern | 8.30 | 11.59 | 78 | 122.0 |
| Node copyFileSync | 4.60 | 6.24 | 15 | 57.8 |
| Node asynchronous copyFile | 4.62 | 0.98 | 31 | 58.3 |

For 1 MiB files the current pattern was slightly faster at 0.82 ms versus 0.86 and 0.92 ms respectively. Windows CPU accounting is coarse for these short runs. Native Node copying warrants an upstream-compatible prototype before any Rust filesystem migration. The current extension must capture the pre-save original within a timeout. Copying a path after the editor overwrites it can save the wrong version. No change to Local History shipped in this experiment.

## Intel macOS 15

The [native Intel job](https://github.com/RChefo/Chefo/actions/runs/50847930284/job/156936986432) succeeded. Its parent run also contains a canceled Apple Silicon queue attempt. [Recorded Intel measurements](benchmarks/search-darwin-x64.json) include service medians from the workflow log and each desktop launch.

| Same 4,655-file Theia checkout | First miss, ms | 18 queries, ms | CPU, ms | Peak RSS, MiB |
| --- | ---: | ---: | ---: | ---: |
| Theia | 62.03 | 716.20 | 380.44 | 121.7 |
| JS control | 33.98 | 546.97 | 162.49 | 119.9 |
| Rust/Wasm | 33.81 | 547.58 | 138.94 | 122.9 |

The Rust service used 23.5% less elapsed time and 63.5% less CPU time than upstream, with peak RSS 1.2 MiB higher. Elapsed time was close to the JavaScript control and CPU use was 14.5% lower.

The job verified and mounted the DMG, copied the app to an isolated Applications directory, detached the image and checked the app's ad hoc signature before and after testing. The native menu, Command-Shift-P, Command-P, rapid file switching, Unicode paths and fuzzy selection worked. Profile restoration, Git Graph and live preview refresh ran alongside ten language fixtures. The test does not cover download quarantine, notarization or Gatekeeper approval.

Three desktop launch pairs used the same signed app with the filter disabled and enabled. Median welcome time was 18,253 versus 18,129 ms, cumulative CPU 21.81 versus 22.65 seconds and summed working sets 1,287.9 versus 1,295.7 MiB. The first small-workspace picker result took 78 versus 107 ms. This small, noisy sample includes a 29 ms increase even as the service benchmark improved. It does not establish faster interactive results on Mac. Use these numbers only for comparisons on that runner.

**Formatting investigation.** The initial Intel run reported zero edits for the Rust-language sample and no change on save. It had exported a minimal build toolchain via RUSTUP_TOOLCHAIN into the running app, unlike the previous release's test environment. A minimal toolchain can leave the user's rustup shim ahead of bundled rustfmt with no installed formatter. The workflow now scopes the override to build and service-test steps and checks a real formatting operation with the packaged binary. The [independent retest](https://github.com/RChefo/Chefo/actions/runs/50853998929/job/156958072764) used exactly the same DMG (SHA-256 `5ea045e2140063ca8a8c1f587afaed1a0f3950aebb24c24bc8dd85f1c32a9435`). The bundled formatter succeeded, the editor returned six edits, save formatting worked and the app signature was still valid. The change in environment is a plausible explanation. The retest ran on another host, so this does not prove a single cause. Its [one additional launch pair](benchmarks/search-darwin-x64-retest.json) is separate from the original medians.

## Apple Silicon macOS 15

After hosted capacity canceled the initial macOS 15 and 26 requests before checkout, the [native ARM64 job](https://github.com/RChefo/Chefo/actions/runs/50854327690/job/156959202833) succeeded with the scoped build toolchain at [71b8839](https://github.com/RChefo/Chefo/commit/71b8839). The runtime was unchanged. [Recorded Apple Silicon measurements](benchmarks/search-darwin-arm64.json) include the service medians and each launch.

| Same 4,655-file Theia checkout | First miss, ms | 18 queries, ms | CPU, ms | Peak RSS, MiB |
| --- | ---: | ---: | ---: | ---: |
| Theia | 45.34 | 470.17 | 283.15 | 136.0 |
| JS control | 31.04 | 412.08 | 109.47 | 130.9 |
| Rust/Wasm | 28.66 | 398.68 | 102.66 | 132.5 |

On this runner the Rust path used 15.2% less elapsed time and 63.7% less CPU than upstream. Peak RSS was 3.4 MiB lower. Against the JavaScript control, elapsed time decreased 3.3%, CPU decreased 6.2% and peak RSS rose 1.6 MiB.

The DMG was verified and mounted. The isolated installed copy passed architecture, menu and keyboard checks, six Quick Open sessions, the productivity suite, ten language smoke fixtures and final signature verification. Rustfmt and the editor formatting test both produced formatted code. Three paired fresh-profile launches using the same app with filtering off and on showed 9,208 versus 9,211 ms median welcome time, 12.69 versus 11.84 cumulative CPU seconds, 1,298.5 versus 1,296.3 MiB summed working sets and 113 versus 89 ms for the first small-workspace picker result. The same sampling and signing limitations apply as on Intel.

## Decision

Keep the filter. The service workload used less CPU than both alternatives on all tested machines. Most of the wall-time benefit is shared with early JavaScript filtering. The Windows installed repeat also showed a visible improvement. There is no consistent whole-application startup or memory improvement. Revisit the small-project Intel result, the isolated Windows outlier and the upstream adapter on the next release benchmark. No new installers were published in this change.


## Reproduce

Follow [the build guide](build.md) and initialize the pinned framework checkout. From the root use the following commands after installing dependencies.

```sh
yarn test:search
yarn bench:search
node tests/history-bench.cjs
```

The history probe needs the prepared productivity extensions. Set `CHEFO_BENCH_TREE` to a different tree and `CHEFO_REPORT` to a distinct basename for each search measurement. Default rounds are five. For these Windows runs the three roots were `framework`, `applications/electron/dist/win-unpacked` (original 1.4.0 build) and `node_modules`. Use the same paths and a stable tree when comparing locally. CPU timing, filesystem caches, installed versions and background processes affect results.

For a Windows comparison with a previous unpacked build still in place, package the candidate to a separate directory. Run these commands on a disposable account without an existing installation, after a normal production build.

```powershell
yarn --cwd applications/electron electron-builder --win nsis --x64 --config.directories.output=dist/rust --publish never
.\tests\install.ps1 Install -SearchCandidate
$env:CHEFO_EXE = "$env:LOCALAPPDATA\Programs\Chefo\Chefo.exe"
$env:CHEFO_LAUNCH_ROUNDS = "5"
node tests/search-desktop.cjs applications/electron/dist/win-unpacked/Chefo.exe
node tests/search-workspace.cjs
node tests/search-workspace.cjs --stress
node tests/installed-integrity.cjs applications/electron/dist/rust/win-unpacked
.\tests\install.ps1 Uninstall
```

Omit the baseline argument for a same-binary desktop comparison with acceleration off and on. The [Mac workflow](../.github/workflows/mac.yml) runs the service benchmark, mounts each DMG and runs the [desktop checks](../tests/mac-installed.sh) on the copied app. The synthetic 10,010-file test is a separate Windows measurement.
