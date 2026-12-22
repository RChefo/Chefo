<img src="theia-extensions/product/src/browser/icons/ember.svg" width="84" alt="Ember, the Chefo mascot">

# Chefo

Chefo is an independent desktop IDE for Windows and macOS built on [Eclipse Theia](https://github.com/eclipse-theia/theia/tree/v1.78.0). Open a repository, follow a symbol through your code, run a task and pause in the debugger without leaving the editor.

**[Chefo 1.5.0-beta.8 pre-release for Windows and macOS](https://github.com/RChefo/Chefo/releases/tag/v1.5.0-beta.8)** · [All releases](https://github.com/RChefo/Chefo/releases) · [Verification and limitations](docs/native-verification.md) · [Report an issue](https://github.com/RChefo/Chefo/issues)

![Chefo Ember welcome screen and workspace actions](docs/welcome.png)

## Desktop tools

The [beta 8 report](docs/native-verification.md) includes measurements, installation checks and unresolved release blockers. See the [earlier preview results](docs/verification-1.5.md) for beta 4.

Use Project Manager to organize workspaces, inspect commits with Git Graph and preview HTML in the editor. Error Lens shows diagnostics beside code, Code Spell Checker checks words, and Local History keeps save-time snapshots. The startup illustration shows Ember at the desk on a transparent background.

Transfer selected settings and shortcuts from VS Code or another Chefo installation. Shared profile transfer, WakaTime and Discord start off. Chefo 1.5 checks for signed release notices automatically. Only **Update Now** authorizes a download and restart. See [settings, privacy and extension choices](docs/productivity.md) and the [release changes](docs/changelog-1.5.md).

## Code assistance

Chefo includes Prettier, ESLint, Python analysis with BasedPyright and Ruff, Go with gopls, C-family tooling with clangd and additional language services in the Windows package. The editor selects a default formatter for each supported language and honors project rules. Search Settings for **Format On**, **Default Formatter**, or **Chefo Language Tools**.

See the [editor and language service guide](docs/language-tools.md) and the [installed Windows results by language](docs/language-compatibility.md) before choosing a toolchain. The latest public release may predate this build.

## Download and verify Chefo 1.5.0-beta.8

**Already running a 1.5 preview?** Choose **preview** under **Settings → Updates**, then **Help → Check for Updates**. Review the signed notes and choose **Update Now** or **Later**. The default stable channel skips prereleases.

For a first install or an upgrade from 1.4, choose the installer for your computer. Before opening it, run the matching command in the download folder. Use PowerShell on Windows or Terminal on macOS.

| Platform | Installer | SHA-256 command |
| --- | --- | --- |
| Windows x64 | [Setup](https://github.com/RChefo/Chefo/releases/download/v1.5.0-beta.8/Chefo-Setup-1.5.0-beta.8-x64.exe) | `Get-FileHash -Algorithm SHA256 .\Chefo-Setup-1.5.0-beta.8-x64.exe` |
| macOS on Apple Silicon | [Arm64 disk image](https://github.com/RChefo/Chefo/releases/download/v1.5.0-beta.8/Chefo-1.5.0-beta.8-mac-arm64.dmg) | `shasum -a 256 Chefo-1.5.0-beta.8-mac-arm64.dmg` |
| macOS on Intel | [x64 disk image](https://github.com/RChefo/Chefo/releases/download/v1.5.0-beta.8/Chefo-1.5.0-beta.8-mac-x64.dmg) | `shasum -a 256 Chefo-1.5.0-beta.8-mac-x64.dmg` |

Compare all 64 digits of the hash with the line for the same filename in [SHA256SUMS.txt](https://github.com/RChefo/Chefo/releases/download/v1.5.0-beta.8/SHA256SUMS.txt). Uppercase and lowercase letters are equivalent. If the hashes differ, do not open the file.

## Install on macOS

Select the arm64 disk image for Apple Silicon or x64 for Intel. Open the disk image, drag Chefo into Applications and launch from there. The builds have an ad hoc signature only. They lack Developer ID signing and Apple notarization. Gatekeeper can prevent launch. Check the release notes before installing. Chefo 1.5 verifies and stages the matching disk image after approval. If macOS requires permission, Chefo opens the verified image and guides you through replacement.

## Install on Windows

1. [Download and verify the installer](#download-and-verify-chefo-140). The Windows build is unsigned. Windows may show an unknown publisher warning.
2. Run the installer, select the installation folder and finish setup. Launch **Chefo** from the Start menu or desktop.
3. To remove Chefo, open **Settings → Apps → Installed apps**, find **Chefo** and select **Uninstall**. User settings and project files are kept separately.

The installer includes the Electron runtime, the editor backend, built-in extensions and a Git fallback. There is no separate Node.js, npm or Git setup to launch the IDE. Projects still need their target runtimes, compilers or external services. For example, to run a Node.js project, install its required Node version.

## Using Chefo

| Goal | Where to start |
| --- | --- |
| Work on a repository | Choose **Open Folder** on Welcome. Check the files before granting workspace trust. |
| Jump to a file | Select **Find files** in the toolbar or press **Ctrl+P**. |
| Find a command | Use the palette button at the right of the toolbar or **F1**. |
| Change the look | Choose **Color Theme** on Welcome. Try **Chefo Ember** in the dark or **Chefo Flour** in daylight. High-contrast and extension themes remain available. |
| Review changes | Open Source Control to inspect diffs, stage changes and commit. A system Git installation takes priority over the bundled fallback. |
| Run and debug | Choose **Terminal → New Terminal**, or press **F5** with a launch configuration. |
| Add language support | Search [Open VSX](https://open-vsx.org/) in Extensions or use **Install from VSIX**. Compatibility depends on the APIs each extension needs. |
| Configure AI | Open **AI Configuration** from Welcome. Choose the providers and models you want to enable. Hosted models may require credentials, and local providers need their own services. |
| Change shortcuts | Choose **Keyboard Shortcuts** on Welcome. Right-click the toolbar to customize its controls. |
| Update | Choose **Help → Check for Updates**. See [signed desktop updates and releases](docs/releases.md). |

![Chefo debugging a small JavaScript program](docs/debug.png)

Chefo keeps its application data separate from Theia IDE. The default user configuration folder is `%USERPROFILE%\.chefo`. Existing Theia and VS Code workspace metadata, extension IDs, command IDs and inter-process interfaces retain their upstream names for compatibility.

## Material Icon Theme

The 1.2 desktop build includes the original [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme) extension and selects it by default. Existing icon theme choices take priority. Search Settings for `workbench.iconTheme` to choose a different theme or None. Search for `material-icon-theme` to change folder styles, icon packs, associations and colors. No separate download is needed. See [icon settings and tests](docs/material-icons.md).

## Discord Rich Presence

The built-in integration is **off by default**. Each shareable field also starts off. Open **Settings → User → Discord Rich Presence** to choose your project, file, cursor line, language icon, timer and activity options independently. Preview your choices locally without running Discord. When you enable sharing, Chefo connects to the Discord desktop client on Windows. This development version uses Chefo’s dedicated Discord application and displays **Visual Studio Code** as the activity name. With language sharing on, the language logo fills the main image and Ember appears as a small transparent overlay. See the [verification report](docs/discord-verification.md) for coverage and remaining work.

Read the [privacy and setup guide](docs/discord.md) or browse the [Discord artwork and key manifest](discord-assets/manifest.json).

## Source and licensing

The [Rust service audit](docs/rust-services.md) covers local directory reads, Quick Open filtering, Local History, Git status counting, icon staging and the maintenance helper. The [benchmark tables](docs/benchmarks/1.5/native/README.md) separate service timings from installed desktop behavior.

The [build guide](docs/build.md) covers production packaging, the test suite and native build prerequisites. See the [design notes](docs/design.md) and [verification record](docs/verification-1.4.md) for the earlier [1.4.0 release](https://github.com/RChefo/Chefo/releases/tag/v1.4.0).

Chefo uses the [MIT-licensed desktop assembly](https://github.com/eclipse-theia/theia-ide/tree/e85b3df9daabcbf9bd41430a46c81b4a7e629072) and all 73 of its direct Theia runtime packages. The [framework submodule](framework) pins the corresponding source. The product uses the published 1.78.0 packages from that project. Its build-time changes to upstream display text and theme picker handling are in [product-build.mjs](applications/electron/product-build.mjs).

Chefo's original product code is distributed under the [MIT license](LICENSE). Eclipse Theia and bundled third-party components retain their own licenses. See [notices](NOTICE.md) and [framework licenses](licenses/theia). Eclipse Theia is a trademark of the Eclipse Foundation. Chefo is an independent distribution and is not endorsed by the Eclipse Foundation.
