# Chefo 1.1.1 Windows release candidate

Tested on Windows 11 x64 on 21 December 2026. The production browser, Node and Electron bundles built successfully and all 19 automated checks passed. The unsigned installer registered the correct version, created working shortcut targets in the Start Menu and on the desktop, and launched the installed executable. After the tests, the uninstaller removed the executable, shortcuts and registration. The installed desktop suite passed welcome, layout, theme selection, settings, AI configuration, extension discovery, source control, search, editing, saving, terminal and Node debugging checks.

The [Discord test report](discord-verification.md) distinguishes live client results from automated privacy checks and lists the remaining release conditions. The [coverage limits](#coverage-limits) still apply.

# Chefo 1.1.0 Windows verification

Tested on 21 December 2026 on Windows 11 x64. The three production bundles built successfully. All 15 product, packaging, privacy and protocol tests passed.

- The unsigned NSIS installer installed the standalone application per user. The shortcut targets and uninstallation entry matched the installed version. The test uninstaller removed the executable, both shortcuts and the Windows registration.
- The installed desktop suite passed welcome, themes, narrow layout, settings, AI configuration, extension discovery, workspace trust, Git, search, file editing and saving, terminal and Node debugging checks.
- The Discord tests checked all 128 field combinations in three activity modes. Simulated pipes exercised reconnects, delayed replies, cancellation, idle clearing, fragmented frames, invalid input and privacy changes.
- The isolated desktop profile showed the preview with sharing off. It ignored a workspace-level option. Restarting preserved the user choices. The Windows Discord desktop client acknowledged a synthetic activity, a change hiding the filename and an explicit clear. A duplicate editor selection did not produce a second acknowledgement. The final test changes a visible field to verify a distinct update.
- All 92 public PNGs matched the exported bytes. The manifest test covered every language ID contributed by the bundled plugins. No check was made from a second Discord account, so external profile rendering and audience visibility remain unverified.
- Five alternating fresh launches per application with the same Electron and extension set gave median welcome times of 4,039 ms for Chefo and 4,088 ms for Theia IDE. Chefo ranged from 3,995 to 5,939 ms. Sharing was off. This small sample does not rule out performance differences on other systems or in long sessions.

The earlier [coverage limits](#coverage-limits) still apply. See the [build guide](build.md) and [Discord guide](discord.md) to reproduce the checks.

# Chefo 1.0.0 Windows verification

Tested on 21 December 2026 on one x64 Windows 11 machine, build 26200, with Electron 45.4.1, Node.js 24.19.0 for development and Eclipse Theia 1.78.0. The production build completed all three esbuild targets. The standalone NSIS installer is unsigned.

## Checks

| Area | Result |
| --- | --- |
| Application and packaging | Seven checks passed. Verified identity, configuration isolation, 73 matching Theia package versions including 25 AI packages, 97 bundled extension manifests, Windows graphics, native modules, license files, embedded Git version and the updater digest. |
| Windows setup | A per-user silent installation created the executable and uninstall entry. Both desktop and Start menu links pointed to the installed executable. Its SHA-256 matched the unpacked build. The uninstaller removed the application, both links and the uninstall entry. |
| Workbench | The installed Electron app opened Welcome, switched Ember → Flour → Ember, handled an empty theme search and Escape, and reflowed without horizontal overflow at a 655 × 700 window size. |
| Tools | Settings, AI Configuration, keyboard shortcuts, the command palette, high contrast, About and the built-in extensions list opened. The extension host exposed Java debugging and TypeScript/JavaScript language features. |
| Project | Opened a disposable Git repository and checked workspace trust, changed files, text search, quick file access, Monaco editing, disk persistence with Ctrl+S and an integrated terminal prompt. F5 started a Node launch configuration and paused in sample.js with local variables and a call stack. |
| Fixes checked | Empty theme picker events no longer caused an exception. The debug status bar now uses light text on dark copper in Ember. The installed desktop suite completed without observed renderer exceptions. |

The [automated tests](../tests) write local screenshots to `artifacts`. The [build guide](build.md) explains how to repeat them.

## Startup sample

Five starts per application per run, alternating order with fresh profiles, measured from Electron launch to a visible welcome widget. Both production bundles used the same Electron executable and plugin set. These are developer-machine measurements. They do not establish a universal speedup or rule out performance differences elsewhere.

| Conditions | Theia IDE median | Chefo median |
| --- | ---: | ---: |
| Installer packaging in progress | 3,948 ms | 4,286 ms |
| Packaging finished | 4,282 ms | 4,126 ms |

## Coverage limits

The suite exercised representative paths. It did not run every upstream test, every third-party extension or every project language. It did not test the complete interactive installer wizard, other Windows versions, a second machine, paid model requests, live collaboration, remote hosts, WSL, containers or an upgrade from an earlier Chefo release. Some VS Code activation events are unsupported by the upstream plugin host. Chefo preserves that compatibility baseline.
