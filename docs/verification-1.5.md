# Chefo 1.5 preview verification

## Desktop checks

The local Windows x64 build of beta 3 passed 46 Node tests. Its NSIS installer registered 1.5.0-beta.3 and created Start Menu and desktop shortcuts targeting the installed executable. The [payload check](benchmarks/1.5/installed-integrity.json) matched all 40,321 files and 2,260,630,349 bytes. No unexpected files were present beyond the normal uninstaller files. Uninstall removed the executable, registration and shortcuts.

Tests launched the installed Windows executable with isolated preferences and synthetic projects. The welcome page, theme preview and cancellation, narrow layout, settings, extension host, Git changes, text search, Quick Open, Monaco save, terminal and Node debugger passed. The productivity check exercised the bundled extensions and automatic live preview refresh. A manual update check reached GitHub. The offline UI test injected a test notice and progress events, exercised Later and cancellation and confirmed dirty editor veto and release after saving. This test alone does not demonstrate a real upgrade.

The [Apple Silicon](https://github.com/RChefo/Chefo/actions/runs/50865605616/job/156998710803) and [Intel](https://github.com/RChefo/Chefo/actions/runs/50865605616/job/156998712998) beta 2 jobs independently installed native DMGs, launched Chefo, checked menus, Command-Shift-P, search, productivity and a language sample, then verified the ad hoc signatures after use. Their parent run failed in Windows provisioning and did not publish.

## Failure coverage

The tests exercise a real local HTTP server with abrupt connection loss, cancellation, 404, short and oversized responses, corrupted bytes and a clean retry. Signature and selection tests cover a different publisher, altered notes, wrong product or version, duplicate or missing architecture, size and digest mismatches, drafts, preview selection and version rollback. A producer test independently signs temporary manifests and replaces an artifact before publication to check rejection. All test keys are ephemeral.

The helper test uses temporary application files, forces an installation failure and verifies the original bytes and failure marker. This is fault injection. It does not reproduce a real power outage, a full-disk partial registry change, corporate endpoint protection, browser quarantine, or a crash after the new application is running.

## Native work

[Raw measurements](benchmarks/1.5) cover local Windows x64 and GitHub-hosted macOS 15 runners. Samples are within-machine comparisons. The Windows search candidate predates the beta 3 packaging changes. Installed Mac search results use beta 2. These figures are not resource guarantees.

| Median milliseconds per operation, original → Rust | Windows x64 | Apple Silicon | Intel Mac |
| --- | ---: | ---: | ---: |
| Dense UTF-8 line, 1,024 offsets | 4.86 → 0.10 | 9.12 → 0.32 | 10.10 → 0.38 |
| 50,000 Git status entries | 1.92 → 1.34 | 5.78 → 1.71 | 3.94 → 2.03 |
| 2,048 history revisions | 37.69 → 9.84 | 6.12 → 11.75 | 10.78 → 14.19 |

Five fresh processes per variant measured cold use, repeated elapsed time, process CPU and peak RSS. Windows Git peak memory fell from 127,188 to 67,324 KiB. History process startup and IPC count toward wall time, while the parent CPU and RSS exclude the child. On Mac, the original synchronous scan finishes faster but blocks the extension host. Rust was faster than the bounded asynchronous alternative on both Macs (13.19 ms ARM, 54.59 ms Intel). The helper scans only large groups. The parent validates individual expiry candidates.

The final local Windows atomic snapshot comparison measured 4.91 ms for 16 MiB versus 8.56 ms buffered, with peak process memory of 60,380 versus 125,192 KiB. At 1 MiB the temporary copy and rename cost 1.46 ms versus 0.82 ms buffered. The synchronous capture protects pre-save content. Only purge work is deferred.

## Search investigation

The Windows [stress run](benchmarks/1.5/quick-open-stress-win32-x64.json) and [installed Intel run](https://github.com/RChefo/Chefo/actions/runs/50870137092) each used 10,010 synthetic files and six launches, alternating three per mode. Every query checked the backend count and actual visible filename. Times are milliseconds across 150 queries per mode, using nearest ranks.

| Machine and mode | Visible median | Visible p95 | Slowest visible | Backend RPC median | Backend RPC p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Windows, original | 62.2 | 96.5 | 106.7 | 58.8 | 93.0 |
| Windows, Rust | 41.3 | 76.7 | 99.3 | 38.2 | 74.0 |
| Intel, original | 68.3 | 135.1 | 355.7 | 63.7 | 125.5 |
| Intel, Rust | 39.7 | 80.4 | 194.4 | 34.0 | 65.3 |

The earlier 2,165.5 ms Windows observation did not recur. The cause remains unidentified. On Intel the improvement is visible in RPC time. A separate framework workload took 811.14 ms originally, 564.13 ms with the JavaScript filter and 547.84 ms with Rust. Parent CPU fell from 404.21 to 142.52 ms. Peak memory rose from 124,448 to 125,364 KiB. Short unfiltered queries showed noise and no reliable advantage.

Three pairs of fresh launches with a tiny project gave mixed results. Intel median welcome time rose from 11.77 to 12.92 seconds and first result from 63 to 85 ms. Apple Silicon went from 6.14 to 6.26 seconds and 48 to 52 ms. Windows went from 5.64 to 5.08 seconds and 61 to 57 ms. The search filter is instantiated on eligible queries, after the welcome measurement. These runs do not establish a causal startup improvement or prove absence of regressions. The large-workspace results cannot be generalized to first use in tiny projects.
