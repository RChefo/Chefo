# Chefo 1.5 preview verification

See the [beta 8 verification report](native-verification.md) for newer native service benchmarks, installed application checks and remaining limitations.

## December 21, 2026 results

Installed copies upgraded from **1.5.0-beta.3 to 1.5.0-beta.4** through the desktop on all three platforms. The test canceled the first live transfer, verified removal of partial files and preservation of the baseline, then approved a second download. Each application shut down normally, restarted into beta 4, loaded the same synthetic workspace and user extension, and removed the completed update files.

| Installed application | Update result | Additional checks | UI captured in beta 3 |
| --- | --- | --- | --- |
| Windows x64 | [Passed](https://github.com/RChefo/Chefo/actions/runs/50902141003/job/157125061949) | Current-user NSIS setup and uninstall registration version | [Offer](upgrade-1.5/offer-win32.png) |
| Apple Silicon | [Passed on retry](https://github.com/RChefo/Chefo/actions/runs/50903031206/job/157128105375) | Native arm64 and ad hoc signature after replacement | [Offer](upgrade-1.5/offer-arm64.png) |
| Intel Mac | [Passed](https://github.com/RChefo/Chefo/actions/runs/50902141003/job/157125061858) | Native x86_64 and ad hoc signature after replacement | [Download](upgrade-1.5/download-intel.png) |

The [recorded events and observations](upgrade-1.5/results.json) include UTC timestamps and extension host IDs. Temporary directory prefixes were removed. The [first Apple Silicon run](https://github.com/RChefo/Chefo/actions/runs/50902141003/job/157125061287) received no automatic notice within 70 seconds. No download started. The same versions passed on a fresh runner without code changes. The [repeat of the original job](https://github.com/RChefo/Chefo/actions/runs/50902141003/job/157132000334) also passed, including live cancellation, retry, restart and cleanup. GitHub marked the [three-platform upgrade run](https://github.com/RChefo/Chefo/actions/runs/50902141003) successful on attempt two. The cause of the first missed notice remains unknown.

These are prereleases on the preview channel. The test used writable per-user locations and synthetic files. It established that unsaved edits block the update until saved. It did not test every third-party extension, unsaved state inside arbitrary webviews, in-progress terminal jobs or the protected Applications folder confirmation path. The progress UI covers download, verification, preparation and handoff. After shutdown, silent Windows setup and the native Mac swap run outside the editor without a live percentage.

The [release guide](releases.md) covers key custody, rotation and recovery. The update manifest is signed independently of OS trust. Windows Authenticode, Apple Developer ID and notarization were unavailable. The Mac jobs validate the bundle's ad hoc signature. These results do not establish that first launch will pass SmartScreen or Gatekeeper on another device.

## Published upgrades

The first two published builds used the protected workflow's recovery dispatch after Windows provisioning failed. Both retained the original tag commits. The dispatch reused successful native Mac artifacts for the matching tag, rebuilt Windows and ran a clean Windows installation test.

| Preview | Tagged source | Build | Manifest signing and publication |
| --- | --- | --- | --- |
| [Beta 2](https://github.com/RChefo/Chefo/releases/tag/v1.5.0-beta.2) | `b4e19b6` | [Build](https://github.com/RChefo/Chefo/actions/runs/50885140049) | [Publish](https://github.com/RChefo/Chefo/actions/runs/50889544512) |
| [Beta 3](https://github.com/RChefo/Chefo/releases/tag/v1.5.0-beta.3) | `00a2738` | [Build](https://github.com/RChefo/Chefo/actions/runs/50885146946) | [Publish](https://github.com/RChefo/Chefo/actions/runs/50889803017) |
| [Beta 4](https://github.com/RChefo/Chefo/releases/tag/v1.5.0-beta.4) | `4e860dc` | [Tag build](https://github.com/RChefo/Chefo/actions/runs/50893292317) | [Publish](https://github.com/RChefo/Chefo/actions/runs/50901209463) |

The beta 4 tag push completed without a recovery dispatch. The isolated signing job used the protected environment, and publication checked the assets while the release was still a draft. A separate check against the public catalogue authenticated the signed offer for each platform and matched all 11 public digests, including the checksum file itself. With beta 3 installed, the preview selector offered beta 4 and the stable selector skipped it. Beta 4 did not offer itself.

The [installed upgrade test](../tests/update-desktop.cjs) uses an isolated profile and a small user extension. The driver authenticates the baseline, installs it and starts the editor. Chefo itself checks GitHub without a repository token, shows the target version and signed notes, and handles the download after approval. The test dismisses the first offer with **Later**, creates an unsaved change and verifies that **Update Now** is blocked. It checks that neither action creates a staging directory. After saving, it approves the update and watches the actual progress UI. It checks the new extension host, installed version, workspace, preview preference, 17-point editor setting, extension activation and saved file contents.

Beta 2 upgraded to beta 3 on [Apple Silicon](https://github.com/RChefo/Chefo/actions/runs/50890719083/job/157085988823) and [Intel](https://github.com/RChefo/Chefo/actions/runs/50890719083/job/157085988843). Both passed post-install signature and CPU checks.

The same upgrade passed locally on Windows x64 with a real per-user installation. The test verified the published beta 2 installer before launching it, canceled the first in-app download and retried. Chefo downloaded the 726,846,655-byte beta 3 installer, verified it, prepared a recovery copy and launched setup after shutdown. The reopened application showed Recipe.txt in the Kitchen workspace. Both the installed executable and the Windows uninstall registration reported 1.5.0-beta.3. The probe confirmed the changed extension host, saved text, workspace and preferences before closing that test window. Uninstallation then removed the registration and shortcuts.

The first Windows runner test stopped before approval because Windows reported the expanded workspace path while the test expected a short temporary path. A second issue was that Playwright's close event could wait for the *restarted* application to exit. The test now compares resolved paths and checks the original Electron process directly. The corrected [Windows runner test](https://github.com/RChefo/Chefo/actions/runs/50899713722/job/157116781758) passed the beta 2 to beta 3 upgrade independently.

## Beta 4 build checks

The [clean Windows runner](https://github.com/RChefo/Chefo/actions/runs/50893292317/job/157117529950) installed the NSIS package and checked registration, shortcuts, desktop workflows, search and uninstallation. See [beta 4 benchmarks](benchmarks/1.5/beta4) for all three platforms, including first use, repeated time, CPU, memory and the slower Mac results.

The [Windows build](https://github.com/RChefo/Chefo/actions/runs/50893292317/job/157094758690) passed 47 Node tests. The [Apple Silicon](https://github.com/RChefo/Chefo/actions/runs/50893292317/job/157094757990) and [Intel](https://github.com/RChefo/Chefo/actions/runs/50893292317/job/157094758700) jobs installed their own native disk images, launched the apps, ran desktop checks and verified the ad hoc bundle signatures.

Both Mac language samples detected all ten modes and observed bracket pairing, quote pairing, indentation, format edits and formatted saves in each. These are smoke tests. The on-type sample changed text only for JavaScript and TypeScript. Paste formatting was observed for Python, C and HTML on both and CSS on Intel. The Intel probe recorded no Python or Go completion, and neither probe recorded a JSON completion. An Apple Silicon inlay-hint request reported cancellation. The results do not establish full language parity.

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
