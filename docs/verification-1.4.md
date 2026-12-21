# Chefo 1.4.0 verification

This is an unsigned Windows and ad hoc signed macOS release candidate. The results apply to specific fixtures and installer builds. They do not establish full feature parity, unrestricted Gatekeeper launch or zero performance regression. For installer digests see SHA256SUMS.txt in [the release](https://github.com/RChefo/Chefo/releases/tag/v1.4.0).

## Windows 11 x64

The assisted NSIS installer was run in unattended per-user mode on a system with no active installation. The installer created a desktop shortcut, Start menu shortcut and uninstall registration. The test verified the registered version and both shortcut targets and launched the installed Chefo.exe with isolated profiles. The executable is unsigned. The installer UI was not manually walked through. After the tests the uninstaller removed the executable, both shortcuts and the registration.

**Integrity** — All 40,313 package files (2,258,298,462 bytes) matched the unpacked build by SHA-256. The test also enumerated unexpected files, allowing the NSIS uninstaller and its icon. There were no mismatches or unexpected files before or after desktop and language checks. The Lua test produced its logs and generated definitions under the isolated profile.

**Automated tests** — All 34 Node tests passed. These include update scheduling, the installer digest and block map, splash transparency, bundled extension pins, profile filtering, merge and backup behavior, consent, subscription cleanup, Material Icon Theme and Discord transport. The updater and WakaTime lifecycle tests substitute controlled clients. They do not send activity or install a remote release.

| Installed scenario | Observed result |
|---|---|
| Desktop | Welcome, narrow layout, themes and canceled theme preview, settings, AI configuration, extension discovery, search, Monaco editing and saving, terminal, Node debugger pause at entry, debugger stop and shutdown passed. |
| Material Icon Theme | The manifest audit exercised 13,403 lookups, decoded 1,261 images and reported zero mismatches. Covered live rename and extension changes, project moves, Explorer, tabs, breadcrumbs, folder changes, theme switches and customizations. |
| Git and projects | Source control discovered changes. Project Manager wrote a saved project. Git Graph displayed a shallow copy of a real Chefo commit, branch and author. Interactive blame overlays and every graph operation were not exercised. |
| Live Preview | The internal browser rendered a loopback HTML page and changed its heading after an on-disk edit. The test stopped the preview server. |
| Error Lens and spelling | Screenshots showed inline TypeScript and spelling feedback, then their absence with the features disabled. TypeScript diagnostics remained available. |
| Local History | Saving with collection off created no test snapshots. After enabling it, the test retrieved a previous snapshot, reapplied the contents through the editor and checked the saved file. No one-click restore is claimed. |
| Extension controls | With Project Manager, Live Preview and Git Graph disabled, their upstream entry points stayed unloaded. WakaTime stayed unloaded on both normal and restricted profiles. |
| Profile transfer | Publishing saved the selected font size. After a local change the test applied the reviewed value and confirmed restoration. Cross-device cloud propagation was not tested. |
| VS Code migration | A test supplied a synthetic User folder to the Electron picker. In the installed review UI it selected a font size, icon theme and shortcut, left an extension unselected, checked the backup and verified the source stayed intact. The test also confirmed an unsupported private setting was excluded. External extension installation was simulated separately. |
| Discord | An initial test hit a Theia restart prompt during rapid preference changes, and an idle retry timed out. The test now waits for preferences to persist and moves the pointer off the control. The final run passed actual idle and hide-on-idle timers, return on input, preview, editing text, independent file and line settings, user-only switches and restart persistence with sharing off. Two additional offline runs passed. No live Discord session was used for this release. |

[Transparent startup illustration](checks/splash.png) · [Inline diagnostics on](checks/inline.png) · [Inline diagnostics off](checks/inline-off.png) · [Internal website preview](checks/preview.png)

### Language and performance evidence

All 93 editor modes completed their fixtures and all 18 configuration checks passed. Of the 93 modes, 83 automatically selected the expected language, 39 produced an expected suggestion, 35 showed a syntax diagnostic, 32 showed a semantic or lint diagnostic and 17 offered a code action under the report criteria. The suite observed 43 format-on-save changes, 9 paste changes and 5 on-type changes. The six processes reported 12 renderer events, including canceled requests and deliberately malformed go.mod inputs. See the [per-mode table](language-compatibility.md) and the release's interactive HTML report and raw language-results.json. A missing observation remains a limitation. Spelling suggestions do not count as programming-language corrections. Running a project can still require an SDK, compiler, interpreter, language-specific dependencies or credentials.

Five alternating fresh-profile launches per build compared the installed 1.4.0 candidate with a packaged 1.1.1 baseline on this Windows PC. Measurement starts before Electron launch. The second milestone checks for an available Seti theme contribution. Memory is the sum of four Electron-reported working sets 2.5 seconds after that milestone. Shared pages can be counted more than once. External processes, peak memory and long-session performance were not measured.

| Median | 1.1.1 | 1.4.0 | Change |
|---|---:|---:|---:|
| Welcome visible | 4,589 ms | 5,132 ms | +543 ms |
| Theme contribution available | 4,615 ms | 5,153 ms | +538 ms |
| Summed working sets | 904 MiB | 1,122 MiB | +218 MiB |

The increase is a regression against that baseline. It spans multiple releases including the new language tools. The comparison does not isolate a single cause. On-demand Git Graph activation, deferred profile commands and keeping WakaTime unloaded limit some startup work. More profiling is needed.

## Native macOS

The [native build](https://github.com/RChefo/Chefo/actions/runs/50835234132) ran on separate macOS 15 Apple Silicon and Intel runners from [the packaging commit](https://github.com/RChefo/Chefo/commit/79c11ad). The Windows build was prepared locally from the corresponding 1.4 sources, with the native Mac menu change confined to the Mac application menu. Later test and documentation updates are included in the release tag.

The scripts checked the native executable architecture, verified the DMG, mounted it read-only, checked the Applications alias and copied Chefo.app to an isolated Applications directory. They detached the image, checked the app signature, ran the bundled Git and language binaries and launched the installed copy. These runs do not reproduce the download quarantine path, an interactive Finder installation or an upgrade over an older version.

- [Apple Silicon](https://github.com/RChefo/Chefo/actions/runs/50835234132/job/156892687830) passed startup, the native Chefo menu, Command-Shift-P, product tools, language probes and the post-test signature check.
- [Intel](https://github.com/RChefo/Chefo/actions/runs/50835234132/job/156892687277) passed image installation, native menus, the language suite and signature checks in the initial run. The [independent repeat on Intel](https://github.com/RChefo/Chefo/actions/runs/50840998952/job/156912844471) passed all three suites and the final signature check. Both runs recorded the same SHA-256 digest for the disk image.

The test launched Git, Go, gopls, Rustfmt and clangd, confirmed the bundled vscgo executable and opened the command palette through Command-Shift-P. The productivity test checks the spelling and TypeScript diagnostics, saves, profile publish and restore, Project Manager, Git Graph, embedded Live Preview and refresh. The original Intel file-open fixture timed out, so the main build workflow reports a failed test step. The follow-up test used the very same disk image, with a 30-second opening budget and a sparse test checkout. This limits the source-control load from absent files.

[Apple Silicon welcome capture](checks/mac-arm64.png) · [Intel welcome capture](checks/mac-x64.png)

The executables have local ad hoc signatures. Neither DMG is Developer ID signed or notarized. Gatekeeper can block launch. This release provides manual macOS updates. The Windows and macOS builds should be treated as release candidates pending signing and additional validation.

### Installed language samples on macOS

A check means the test observed a result on that sample. A dash means it did not. Completion checks a matching label, which can also be a snippet or a word suggestion. Syntax and lint use separate samples. Spelling results are excluded. Format records a provider edit. Save, paste and type record changes beyond the supplied text. These checks cannot establish comprehensive support.

| Mode | CPU | Completion | Syntax | Lint | Format | Save | Paste | Type |
|---|---|---|---|---|---|---|---|---|
| javascript | arm64 | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| javascript | x64 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| typescript | arm64 | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| typescript | x64 | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| python | arm64 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – |
| python | x64 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – |
| go | arm64 | ✓ | ✓ | ✓ | ✓ | ✓ | – | – |
| go | x64 | ✓ | ✓ | ✓ | ✓ | ✓ | – | – |
| rust | arm64 | ✓ | – | – | ✓ | ✓ | – | – |
| rust | x64 | ✓ | – | – | ✓ | ✓ | – | – |
| c | arm64 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – |
| c | x64 | ✓ | – | ✓ | ✓ | ✓ | ✓ | – |
| html | arm64 | ✓ | – | – | ✓ | ✓ | ✓ | – |
| html | x64 | ✓ | – | – | ✓ | ✓ | ✓ | – |
| json | arm64 | – | ✓ | ✓ | ✓ | ✓ | – | – |
| json | x64 | – | ✓ | ✓ | ✓ | ✓ | – | – |
| css | arm64 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – |
| css | x64 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – |
| lua | arm64 | ✓ | ✓ | ✓ | ✓ | ✓ | – | – |
| lua | x64 | ✓ | ✓ | ✓ | ✓ | ✓ | – | – |

Renderer event counts were 1 on Apple Silicon and 1 on Intel. The per-mode results show what the probes observed even when a request was canceled.

The table uses the language results from the original disk-image jobs on both architectures. The one event on each was a canceled inlay hint request. All ten samples formatted on save, while Rust and HTML lacked the tested code diagnostics and JSON did not offer the expected completion. The Intel C sample lacked a syntax result in that run. Additional languages, external compilers and project-specific combinations remain unverified on macOS.

## Problems found during verification

- Publishing initially used the wrong configuration directory in an isolated profile. The extension now receives the active profile path explicitly.
- Project Manager opened a release-notes tab on startup. The adapter keeps the Chefo welcome view in front and retains the upstream command.
- An early Git Graph build created runtime files for upstream installation reporting. The final package removes its startup and uninstall reporting hooks. The early test could have sent an installation event including extension and host versions and a nonce. Receipt by the service was not established.
- One early Windows test harness stalled after debugging. The final test waits for the status bar to leave debugging mode before closing the window. The language suite also waits for its test profiles to finish.
- The initial Mac preview fixture used two spellings of the same temporary path. Resolving the symlink before opening the workspace corrected the test. Native menu inspection also exposed an upstream application label.
- The Go client installed vscgo inside an early Mac bundle, changing its signed contents. Chefo now preinstalls the matching upstream helper before signing. Lua logs and generated definitions default to the profile to avoid writing into the application.

## Remaining external checks

A real update to a newer release, live WakaTime account setup and statistics, signed and notarized distribution, live Discord rendering, AI-provider calls, private Git remotes and third-party account flows were not verified here. Settings transfer is explicit and depends on the chosen directory being available on both devices. See the [feature guide](productivity.md) for configuration and limitations.
