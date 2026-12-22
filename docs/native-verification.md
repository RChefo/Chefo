# Chefo 1.5 native service verification

This is a prerelease engineering report. The [component audit](rust-services.md) explains integration decisions, alternatives and controls. The [measurement tables](benchmarks/1.5/native/README.md) include first calls, steady-state time, peak RSS, CPU and individual samples.

**Stable is blocked.** The strongest result is faster local directory enumeration. CPU time fell in the measured large-workspace runs. Results do not establish a general improvement in launch latency, RAM consumption or visible search speed. The OS-specific tests below used automation and synthetic data. No interactive Mac desktops were available. Live Discord sharing stayed off. External AI accounts, personal sync providers and every third-party extension or menu combination were outside these checks. The release key authenticates update manifests. Windows Authenticode, Apple Developer ID signing and notarization remain unavailable. macOS Gatekeeper or Windows reputation checks may therefore interrupt real installations.

## Release decision

| Platform | Installed beta 4 to beta 7 | Installed beta 8 and updates | Outstanding evidence |
| --- | --- | --- | --- |
| Windows x64 | 12 timed launches, 2 editor sessions, 32 additional beta 7 launches | Clean install and in-app upgrade passed on hosted Windows | Search outliers, renderer errors, strict build comparisons, sustained memory use |
| macOS Intel | 12 timed launches, 2 editor sessions, 16 additional beta 7 launches | Native app and in-app upgrade passed on hosted Intel | Search outliers and hands-on checks |
| macOS Apple Silicon | 12 timed launches and 2 editor sessions | Native app passed the release sample. The beta 4 client did not show the offer | Upgrade, Explorer latency, Java save, offline idle preview and hands-on checks |

The measurements cover individual workloads. An installed new app and a successful upgrade from an older app are separate criteria. Neither automated result certifies all extensions or workflows. The native service gains justify keeping the measured changes in preview while investigating the open issues.

## Rust share of Chefo source

The repository wraps Theia and its ecosystem through dependencies. A percentage of source lines cannot measure how many user-visible features, CPU cycles or bytes of installed software were migrated. This inventory counts Chefo's checked-in nonblank physical lines, including comments, across rs, ts, tsx, js, jsx, cjs and mjs. Running `node tests/source-share.cjs` reads each exact tag without rebuilding. Dependencies, generated bundles, CSS, licenses, assets, shell scripts and data are excluded. The product subset covers applications, theia-extensions, rust and tools. The runtime estimate also excludes build.rs, esbuild.mjs and the two build adapters.

| Tag | Runtime Rust / total | Runtime share | Product including builds | All counted files including tests |
| --- | ---: | ---: | ---: | ---: |
| 1.5.0-beta.4 | 322 / 3,685 | 8.738% | 8.355% | 3.675% |
| 1.5.0-beta.5 | 322 / 3,774 | 8.532% | 8.166% | 3.594% |
| 1.5.0-beta.6 | 581 / 4,140 | 14.034% | 13.487% | 6.101% |
| 1.5.0-beta.7 | 691 / 4,304 | 16.055% | 15.443% | 7.041% |
| 1.5.0-beta.8 | 691 / 4,304 | 16.055% | 15.385% | 6.904% |

The increase since the previously published beta 4 is 369 runtime Rust lines and 7.32 percentage points. JS and TS runtime lines also increased, from 3,363 to 3,613. The additional code includes integration and recovery paths. Several operations already used Rust compiled to WebAssembly or a separate process. The main savings there come from moving less data or avoiding process startup.

## Installed desktop comparison

The timings compare the beta 4 and beta 7 installers on the same machine. Beta 8 uses the same native service sources. Its update notification adapter and packaging tests changed. The benchmark does not measure the performance of installing an upgrade. Each platform has a separate run. Do not compare absolute timings across machines.

### Windows x64

The [Windows job](https://github.com/RChefo/Chefo/actions/runs/51097807211/job/157784552860) completed all 12 launches before the separate Intel job stalled. The [raw observations](benchmarks/1.5/native/paired-win32-x64.json) include three beta 4 launches, three candidate fallback launches and three each for the production and alternate watcher configurations. Native traces showed theme staging, disk listing and search only in the expected variants. Each query returned exactly one result.

| Median or specified statistic | Beta 4 | Beta 7 | Change |
| --- | ---: | ---: | ---: |
| Welcome visible | 5,883 ms | 5,697 ms | −3.2% |
| Directory read after first | 111 ms | 5.4 ms | −95.1% |
| Query to visible result | 57.9 ms | 57.3 ms | −1.0% |
| Query to visible result p95 | 64.3 ms | 62.1 ms | −3.4% |
| Slowest visible result | 169.7 ms | 69.5 ms | −59.0% |
| Active process tree CPU | 27.06 s | 24.05 s | −11.1% |
| Idle process tree RSS | 1,754 MiB | 2,086 MiB | +18.9% |
| Active process tree RSS | 1,765 MiB | 1,939 MiB | +9.9% |

Disabling the native paths in beta 7 increased repeated directory reads to 114.8 ms. The same control reached the welcome screen in 5,741 ms, only 44 ms behind the default. The maximum Windows query took 169.7 ms with 165.1 ms spent in the backend round trip. This narrows the source of that sample but does not distinguish ripgrep startup, filesystem stalls and scheduling. A lower maximum over 150 queries cannot establish that spikes are eliminated.

An independent mixed editor session completed 29 opens and three verified saves per version. Median open time rose from 202 to 219 ms. The 95th percentile fell from 364 to 329 ms. The highest sampled RSS grew by 2.4% and final RSS by 5.5%. Live process CPU fell by 5.6%. The sample count is too small to infer long-term memory growth.

The higher idle RSS warranted a [32-launch Windows repeat](https://github.com/RChefo/Chefo/actions/runs/51102967353). With beta 7 held constant, native theme and native disk/search were varied separately in two balanced four-round blocks. This job ran on a new VM. Compare columns within this trial. The eight fallback and eight default launches produced the following medians using the nearest rank, which picks the lower middle value for eight samples.

| Metric | Fallback | Default | Change |
| --- | ---: | ---: | ---: |
| Welcome | 6,031 ms | 6,019 ms | −0.2% |
| Subsequent directory read | 199.6 ms | 5.8 ms | −97.1% |
| Visible match | 60.1 ms | 60.6 ms | +0.8% |
| Idle RSS | 1,778 MiB | 1,755 MiB | −1.3% |
| Active RSS | 1,771 MiB | 1,775 MiB | +0.2% |
| Settled RSS | 1,518 MiB | 1,520 MiB | +0.1% |
| Settled private memory | 1,138 MiB | 1,127 MiB | −1.0% |
| Settled cumulative CPU | 29.83 s | 26.34 s | −11.7% |

The [repeat](benchmarks/1.5/native/memory-win32-x64.json) did not reproduce the large RSS shift. At the last sample, CPU was 26.25 s with only directory and search enabled and 29.31 s with only native theme staging. The disk and search combination accounts for most of the CPU difference in this workload. RSS sums can count shared pages more than once. The private memory estimate uses [Win32_Process](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-process) PrivatePageCount, checked against PrivateMemorySize64 locally. Neither the last sample around 30 seconds nor the three-minute session establishes a sustained RAM reduction. Earlier and later samples are retained.

### Intel macOS

The [Intel job](https://github.com/RChefo/Chefo/actions/runs/51106017386) completed both installations, all 12 timed launches, all 600 searches, both editor sessions and the extension-host assertions. The job failed during test teardown. The window closed in 308 ms and the driver logged exit code zero 475 ms after beginning shutdown, but its Playwright close promise remained pending until timeout. The [raw results](benchmarks/1.5/native/paired-darwin-x64.json) were persisted before the timeout. An earlier attempt stalled after one fallback launch and is excluded. The replacement driver closes the native Mac window and waits for process exit.

| Median or specified statistic | Beta 4 | Beta 7 | Change |
| --- | ---: | ---: | ---: |
| Welcome visible | 16,237 ms | 11,733 ms | −27.7% |
| Directory read after first | 223.8 ms | 23.2 ms | −89.6% |
| Query to visible result | 47.5 ms | 45.5 ms | −4.2% |
| Query to visible result p95 | 78.3 ms | 119.1 ms | +52.1% |
| Slowest visible result | 153.1 ms | 512.8 ms | +234.9% |
| Active process tree CPU | 53.6 s | 49.96 s | −6.8% |
| Active process tree RSS | 1,744 MiB | 1,720 MiB | −1.4% |

The fallback reached the welcome screen in 12,505 ms, so attributing the entire startup change to Rust would overstate the evidence. In both default launches with a search above 400 ms, the process count rose from seven to ten between samples. The largest delays spent 418.1 and 502 ms in backend RPC. Simultaneous background startup is a possible contributor. The timings do not prove causality. In a separate small workspace, median editor open time fell from 514 to 384 ms, with 24 opens before and 26 after, and three verified saves in each session.

The extension-host check confirmed revision discovery, deletion of 1,024 expired files and preservation of the unrelated file and directory. The median scan fell from 21.81 to 11.69 ms. Git status counting rose from 2.06 to 3.43 ms, contrary to the five-process service comparison. The host ran the native block before the fallback block during extension startup. Keep this discrepancy visible when evaluating Git performance.

The [independent Intel repeat](https://github.com/RChefo/Chefo/actions/runs/51111990855) completed cleanly. It alternated the WebAssembly and native search filters in eight pairs, keeping other services enabled. In [400 queries per filter](benchmarks/1.5/native/latency-darwin-x64.json), median visible time moved from 42.5 to 42.8 ms, p95 fell from 92.4 to 84.7 ms and p99 fell from 192.4 to 191.2 ms. There were 20 versus 18 queries above 100 ms. The longest native query took 505.2 ms, including 358.2 ms in backend RPC, with ten processes at both sample points. The longest WebAssembly query took 474.1 ms with 462.4 ms in backend RPC. Both occurred in the same pair. This run did not reproduce the p95 regression. It also rules out explaining every stall by a change in sampled process count. Intermittent tail delays remain open.

The repeat ran the installed host checks again. Median Git counting was 1.844 ms with the previous path and 0.743 ms with the native path. Snapshot scans took 20.595 and 6.620 ms. No repository operation or extension activation was replaced by a synthetic timer in the desktop workload. The Git comparison itself measures only the count of 50,000 supplied status records.

### Apple Silicon macOS

The [Apple Silicon job](https://github.com/RChefo/Chefo/actions/runs/51117755834) installed both versions on the same hosted arm64 Mac. The [raw measurements](benchmarks/1.5/native/paired-darwin-arm64.json) cover all 12 launches and both mixed sessions. All 96 listings returned 4,096 unique regular files and each of 600 searches returned the requested single match. Later functional checks in this job failed. Their results are separate from the timing assertions.

| Median or specified statistic | Beta 4 | Beta 7 | Change |
| --- | ---: | ---: | ---: |
| Welcome visible | 7,987 ms | 6,935 ms | −13.2% |
| Directory read after first | 83.2 ms | 6.8 ms | −91.8% |
| Query to visible result | 31.9 ms | 29.5 ms | −7.5% |
| Query to visible result p95 | 59 ms | 42.6 ms | −27.8% |
| Slowest visible result | 102.4 ms | 50.1 ms | −51.1% |
| Active process tree CPU | 28.12 s | 20.64 s | −26.6% |
| Active process tree RSS | 2,042 MiB | 2,085 MiB | +2.1% |

The beta 7 fallback recorded 69.9 ms for listings, 28.6 ms for visible search and 25.28 seconds of active CPU. In the installed extension host, native revision scanning took 2.889 ms versus 7.242 ms with the fallback. Git counting took 0.693 versus 0.687 ms. In the small workspace, each version completed 26 opens and three saves. Median open time fell from 494 to 397 ms and peak sampled RSS fell 9.2%. Final cumulative CPU rose 6.1%.

The first Explorer create, rename and delete cycle took 684, 511 and 761 ms on beta 4 and 714, 1,118 and 1,035 ms by default on beta 7. The median rose 51.3%. This includes watcher delivery, UI work and the browser driver's variable polling interval. All changes appeared without a manual refresh. The [isolated](https://github.com/RChefo/Chefo/actions/runs/51131154986) [repeats](https://github.com/RChefo/Chefo/actions/runs/51134895784) could not acquire a hosted Apple Silicon runner. The increased refresh time remains unresolved.

### Installed beta 8

The [release build](https://github.com/RChefo/Chefo/actions/runs/51097039735) installed the Windows executable on a clean runner and copied each native Mac app out of its mounted DMG. Mac tests verified the binary architecture, ad hoc signature, native menu, Command-Shift-P, long update prompt, productivity sample, ten language samples and repeated Quick Open. The Apple Silicon language sample recorded zero renderer events and Intel recorded two. The long-message UI test displayed both actions without expanding the notification and selected Later. It used synthetic notes and did not attempt installation.

The [Windows builder](https://github.com/RChefo/Chefo/actions/runs/51097039735/job/157781855448) passed all 60 package and unit tests with zero skipped. A local rerun initially picked up stale beta 3 build output. After authenticating the published beta 8 installer and extracting its payload, the cross-machine run passed 28 of 30. The two strict same-build comparisons failed. The adapter differed only in CRLF line endings. The packaged gopls used CGO_ENABLED=1 and the local build used 0. The [independent payload check](../tests/release-payload.cjs) confirmed identical adapter text after normalization, locked dependencies, Go toolchain version, module versions, module checksums and non-CGO build settings. The packaged build information matched its notices. The other five native language tools were byte-identical. The original byte checks remain enabled. The extracted Windows beta 8 ran the native extension-host assertions locally, including revision discovery and cleanup. This check used the extracted application, separate from the hosted installation test.

The [small workspace test](../tests/search-desktop.cjs) loaded beta 8 twice on Windows and six times on each Mac, alternating filter off and on. The median first visible result changed from 43 to 46 ms on Apple Silicon, 61 to 61 ms on Intel and 105 to 98 ms for the single Windows pair. Intel's highest first-query latency was 414 ms without filtering and 79 ms with it. Startup measurements precede any query. Their variability, including a 10.6% difference between Intel groups, cautions against attributing single-digit changes to search. See the raw [Windows](benchmarks/1.5/native/desktop8-win32-x64.json), [Apple Silicon](benchmarks/1.5/native/desktop8-darwin-arm64.json) and [Intel](benchmarks/1.5/native/desktop8-darwin-x64.json) measurements.

On this PC the [installed beta 4 versus extracted beta 8 comparison](benchmarks/1.5/native/extracted-win32-x64.json) completed 12 launches, 600 queries and all 96 listing checks. Windows active CPU fell from 21.09 to 18.50 seconds and active working set changed from 1,859 to 1,854 MiB. Subsequent directory reads fell from 95 to 3.9 ms. Visible matches took 43.4 versus 43.5 ms. Welcome rose from 3,904 to 3,960 ms and trust plus theme readiness from 4,929 to 5,348 ms. The beta 8 fallback reached that point in 5,323 ms. Both builds ran in the background, from different paths on the same drive. This comparison does not isolate installation location, cache effects or security software.

A further local run passed 41 tests with no skips across search, native services, migration, Discord, tracking, manifest verification, update consent and recovery. The local and packaged native service binaries have different byte digests. A separate run set `CHEFO_TEST_NATIVE_DIR` to the authenticated beta 8 extraction's resources/native directory. [All eight service checks](../tests/services.test.cjs) passed against that library under Node, including Unicode and link handling, expiry, status counting, revision discovery, pruning, busy file retries, filtering and independent theme files. This is a binary compatibility check outside Electron.

### Explorer and search follow-up

The [16-launch Explorer repeat](benchmarks/1.5/native/watch-extracted-win32-x64.json) on this PC compared the same extracted Windows beta 8 with only the directory reader varied. Eight alternating pairs used 50 searches, one initial Explorer cycle and ten further cycles each. Each change had to appear in the Explorer before the next one began. With a fixed 16 ms polling interval plus driver overhead, 80 cycles per variant took 362.99 versus 359.09 ms at the median and 389.54 versus 396.61 ms at p95. Directory reads fell from 54.7 to 3.7 ms. Active CPU fell 7.2% and RSS fell 0.6%. End-to-end refresh gains are much smaller than provider gains. This Windows result cannot settle the separate Apple Silicon observation.

During that repeat, visible queries took 182.5 ms with the original reader and 181.2 ms with Rust. These values are much slower than 43.4 and 43.5 ms in the earlier local comparison. The worst two results by variant took 563.1 and 547.5 ms, of which 560 and 545 ms were backend round trips. Both variants retained native search. Differences across runs on this machine exceed the difference between readers within the repeat.

The [Windows process experiment](benchmarks/1.5/native/traversal-local-win32-x64.json) compared the installed beta 4 and extracted beta 8 ripgrep executables after confirming identical SHA-256 digests. Thirty-two rotations per row measured time to process creation, first output and close outside Electron. Even the version command took 77.9 and 93.8 ms at the median. One file took 99.7 and 98.7 ms. Listing 10,106 files took 117.3 and 113.7 ms. Process startup and shutdown can be expensive independently of enumeration. These observations cannot explain the full duration or establish the cause of a particular spike.

The [in-process experiment](../tests/traversal/src/lib.rs) took 1.05 ms for one file and 44.30 ms for the large case on this PC. It matched all seven file sets and the cancellation check passed. The first path differed in six of seven cases. Theia can stop at a limit, and an earlier match can then change the visible result set. The test also assembles a complete bounded batch before returning. No end-to-end speedup is claimed for this prototype.

The [hosted Windows control](https://github.com/RChefo/Chefo/actions/runs/51134903268) used the installed beta 7 executable. On this host the version command took 17.85 ms and the large enumeration took 38.01 ms versus 28.80 ms in Rust. The [raw data](benchmarks/1.5/native/traversal-win32-x64.json) show that the high local process overhead did not reproduce on a fresh Windows VM.

The [Intel macOS control](https://github.com/RChefo/Chefo/actions/runs/51134912102) matched all seven sets and passed cancellation. On one file the median fell from 13.34 to 0.73 ms. On 10,106 files it rose from 30.11 to 33.77 ms, even as p95 fell from 72.39 to 46.17 ms. The [observations](benchmarks/1.5/native/traversal-darwin-x64.json) rule out a consistent median improvement across the tested machines.

The scale check below repeated the same synthetic file layout with 960 sections instead of 60. Each row is a separate local run with 32 rotations. Relative changes use the extracted beta 8 executable from that same row. The four-worker variant uses the parallel walker with synchronized bounded output.

| Files | Workers | ripgrep median | Prototype median | Change | Prototype p95 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| [10,106](benchmarks/1.5/native/traversal-local-win32-x64.json) | 1 | 113.75 ms | 44.30 ms | −61.1% | 61.12 ms |
| [10,106](benchmarks/1.5/native/traversal-local-parallel-win32-x64.json) | 4 | 115.94 ms | 27.43 ms | −76.3% | 33.90 ms |
| [100,106](benchmarks/1.5/native/traversal-local-wide-win32-x64.json) | 1 | 153.42 ms | 490.20 ms | +219.5% | 581.57 ms |
| [100,106](benchmarks/1.5/native/traversal-local-parallel-wide-win32-x64.json) | 4 | 169.22 ms | 178.39 ms | +5.4% | 189.49 ms |

On the larger workload parallel traversal improved tail latency against the packaged executable's 261.60 ms p95 but still lost on median. The first differing path moved from index zero to five. No threshold is available before counting the files, and maintaining a second index would require reliable invalidation. These results support keeping ripgrep's existing Rust traversal in production.

### Language and shutdown checks

The [Windows language run](https://github.com/RChefo/Chefo/actions/runs/51104693190) exercised all [93 registered modes](languages-win32-x64.md) and passed all 18 project and settings assertions. It wrote every sample. Of these, 43 showed formatter edits and a save change, 38 showed the expected completion label, ten showed a paste change and five showed a typing change. The test applied the ESLint no-var quick fix. The renderer emitted 24 error events including deliberately invalid Go inputs, cancellations and 15 opaque object messages. Those 15 events are unresolved. Coverage varies by mode and project.

The first two Windows sweeps reached the shutdown timeout in the Java group. No late dirty document was reported on the repeat. A local installed beta 4 run with Java, XML, Dockerfile and TeX closed the editor window in 28 ms. The process exited normally after 30.9 seconds. During the delay JDT LS was still running and its main thread was waiting in LanguageServerApplication.start. In the successful Windows beta 7 sweep the windows closed in 56–82 ms and all six processes exited with code zero. One took 34.9 seconds. Allowing 90 seconds to observe process exit improved test accuracy. Slow shutdown remains open. No language process was disabled or force-terminated to pass this check.

The [Intel sweep](https://github.com/RChefo/Chefo/actions/runs/51104702528) passed the 18 settings checks and wrote all [93 samples](languages-darwin-x64.md). It recorded 37 matching suggestions, 41 format and save changes, eight paste changes and three typing changes. All six profiles exited in under 2.5 seconds. Ten renderer events came from invalid Go files or canceled work. Previous attempts used a Windows resource path for an ESLint fixture, then timed out on the first JavaScript document. The repeat used the installed Resources directory and allowed 45 seconds for document opening. The probe explicitly selects a language if detection fails. Windows and Intel both detected 83 of 93 automatically.

The first Apple Silicon sweep detected 83 of 93 modes and passed the 18 settings checks. Java exceeded the nine-second save deadline. The other 92 document writes were confirmed. The renderer recorded ten events, including a format-on-save timeout and one opaque object. The test cannot attribute the format timeout to a specific file.

### Functional and update checks

The [Windows feature job](https://github.com/RChefo/Chefo/actions/runs/51097827200/job/157784636886) passed before the queued ARM job was canceled. The [Intel retest](https://github.com/RChefo/Chefo/actions/runs/51106027527/job/157813545735) passed multi-root moves, offline Discord preferences, idle and restart checks, profile transfer, VS Code import, spelling, Local History restoration, Live Preview refresh and Git Graph. Its single-root icon test timed out after exercising the entire icon catalog. Earlier failures included a premature picker selection, inconsistent short and canonical paths, and waiting for trust or restart while the splash was visible.

The [separate Intel icon run](https://github.com/RChefo/Chefo/actions/runs/51109200633) passed after separating interactive editing from bulk decoding and yielding between batches. It covered creation, rename, move, extension changes, folder matching, custom associations, switching to Seti and None and back, custom colors and a cloned icon. The independent bulk pass checked 13,403 mappings and decoded 1,261 images with zero mismatches on both Windows and Intel. This isolates a stress condition in the driver. It does not prove a particular cause for the earlier timeouts.

The [Apple Silicon feature repeat](https://github.com/RChefo/Chefo/actions/runs/51128094044) passed all three icon stages after the combined job's timeouts. The audit verified 13,403 mappings and decoded 1,261 images without mismatches. The multi-root move, productivity, preference and migration checks passed. The offline preview did not show Idle within 80 seconds. The test now confirms each idle setting on disk and records the elapsed time since input. On Windows the extracted beta 8 preview transitioned after 60.49 and 60.21 seconds. Both isolated processes closed normally and sharing stayed off across restart.

The [first beta 4 to 6 upgrade attempt](https://github.com/RChefo/Chefo/actions/runs/51091839233) exposed long notices with collapsed buttons. The [repeat](https://github.com/RChefo/Chefo/actions/runs/51093828968) expanded the notices in the old client and passed on Windows and Intel. Beta 8 opens long Chefo update offers expanded. Its own release notes are short enough for older clients. GitHub Actions [built](https://github.com/RChefo/Chefo/actions/runs/51097039735), [signed the manifest and published](https://github.com/RChefo/Chefo/actions/runs/51107184439) the [beta 8 prerelease](https://github.com/RChefo/Chefo/releases/tag/v1.5.0-beta.8). The desktop authentication code accepted each of the three signed release entries.

Actual upgrade checks used installed beta 4 copies with isolated test data on the preview channel. Both [Windows](https://github.com/RChefo/Chefo/actions/runs/51108049461/job/157820656559) and [Intel](https://github.com/RChefo/Chefo/actions/runs/51108049461/job/157820655709) detected beta 8, displayed both actions, deferred without staging, blocked an unsaved edit, saved, approved, canceled a transfer, retried with approval, verified the signed package and restarted. The installed binary reported beta 8. A new process loaded the test workspace, font size 17, preview channel and probe extension. The saved file was intact and staging files were removed. These checks cover those fixtures only. The separate local Windows installation remained on beta 4.

The [Apple Silicon upgrade](https://github.com/RChefo/Chefo/actions/runs/51115968003/job/157848545165) launched beta 4 but did not display the beta 8 notification within 70 seconds. It did not reach download or installation. The driver now requests a larger window, waits up to 100 seconds and checks public catalogue availability after a timeout. No offer is injected. GitHub could not assign an arm64 runner on [subsequent](https://github.com/RChefo/Chefo/actions/runs/51130889241) [attempts](https://github.com/RChefo/Chefo/actions/runs/51134230501). The cause of the missing offer is unresolved. The [language](https://github.com/RChefo/Chefo/actions/runs/51130192880), [offline feature](https://github.com/RChefo/Chefo/actions/runs/51130460017) and [combined](https://github.com/RChefo/Chefo/actions/runs/51134043870) retries also ended before acquiring a hosted Mac. These cancellations provide no functional evidence.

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
| Repeated theme staging vs Node | 14.4% | 51.8% | 56.5% |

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
