# Chefo desktop tools

Open Settings with Ctrl+, on Windows or Command+, on macOS. Search by the setting names below. The command palette opens with Ctrl+Shift+P or Command+Shift+P.

## Updates

Chefo 1.5 checks GitHub Releases after startup and then hourly. Disable `updates.checkForUpdates` for manual checks only. Use **Help → Check for Updates** at any time. Set `updates.checkInterval` to 15–10080 minutes. The stable channel skips all prereleases. Select **preview** in `updates.channel` to include them.

Review the version and signed change summary, then choose **Later** or **Update Now**. Later downloads nothing. Updates never install on exit and the old `updates.autoInstall` preference has no effect. Save dirty editors and close additional windows before approving. You can cancel during download. Chefo verifies the package and prepares recovery before requesting a normal restart. If macOS needs permission to replace the bundle, follow the directions shown with the verified disk image. See [release controls and limitations](releases.md).

## Transfer a profile

**Chefo Profiles** uses a user-selected folder and explicit publish and apply operations. For two machines, choose the same synced or mounted folder on both. Each device needs its own absolute path under `chefo.sync.folder` and explicit consent via `chefo.sync.enabled`.

1. Choose the categories you want with `chefo.sync.settings`, `chefo.sync.themes`, `chefo.sync.shortcuts` and `chefo.sync.extensions`.
2. Run **Chefo → Publish Settings to Sync Folder** on the source. Check the destination and counts. Confirm only if you intend to replace the previous snapshot.
3. On the destination run **Chefo → Apply Settings from Sync Folder**. Check the individual items, press OK and choose which values win on conflicts. Extension installs require network access to Open VSX and run third-party code. Select only trusted extensions.
4. If needed, close Chefo and recover the previous settings or keymaps from the backup path shown after import. Backups remain on that device.

For migration, use **Chefo → Import from Visual Studio Code** and select the VS Code User directory containing settings.json and keybindings.json. Installed extension IDs come from the current OS user's standard .vscode/extensions/extensions.json index. Disable the command with `chefo.migration.enabled`. Import never writes to VS Code.

Chefo uses the [portable setting list](../tools/profiles/transfer.js) for editor behavior, formatting, files, themes and related options. It maps simple VS Code keybindings into Theia keymaps. Command IDs, keyboard layouts, platform-specific bindings and when clauses can differ between products. A theme needs a matching installed contribution. Extension IDs are reviewed for installation, with no removal of local extensions or transfer of their data. Marketplace-only extensions, custom profile layouts, command arguments, account tokens, machine paths in unsupported settings and service opt-ins are excluded or unsupported. The snapshot is readable JSON. Use private storage and protect it as user data. File replication is provided by your chosen drive or folder service. There is no automatic background merge.

## Workbench

| Feature | How to use it | Control |
|---|---|---|
| Project Manager | Save the current workspace with **Project Manager → Save Project**, then open favorites from the project view. | `chefo.features.projects` |
| Git Graph | Run **Git Graph → View Git Graph**, then select a commit to inspect changes. Use the bundled Git commands for blame. | `chefo.features.gitGraph` and `git.blame.editorDecoration.enabled` |
| Live Preview | Open a trusted HTML file and start the internal preview. Edits refresh the embedded page. Stop the server from the command palette. | `chefo.features.livePreview`, `livePreview.hostIP` and `livePreview.autoRefreshPreview` |
| Local History | Save a file and use **Local History** to inspect snapshots and compare a previous version. Copy wanted changes from the comparison and save. | `local-history.enabled` is 0 for off, 1 for always and 2 for workspace files. Check `local-history.path`, `local-history.exclude` and `local-history.daysLimit`. |
| Error Lens | Read inline diagnostics from existing providers. Adjust severity filters and display in Settings. | `errorLens.enabled` |
| Code Spell Checker | Review underlined words and add domain terms through quick fixes or project dictionaries. | `cSpell.enabled` |
| WakaTime | Enable in User settings only if you intend to send coding activity to WakaTime. Complete the upstream account and CLI setup, then use its status item and dashboard. | `chefo.features.wakatime` is off by default. |

Reload the window after changing the Project Manager, Git Graph or Live Preview activation switch. The settings control activation of the upstream extension. Static command labels can remain visible. Local History is a local copy of saved content and can retain sensitive material. Adjust exclusions before editing such files. Disabling collection does not erase previous copies. WakaTime may download its own CLI and receive file or project information after opt-in. Chefo's sync never enables it on another machine. Discord has its own independent [privacy controls](discord.md).

## Integration decisions

The audit covered the pinned Theia 1.78 desktop assembly, Electron main services, plugin host, existing VS Code Git extension, SCM, markers, timeline, editor, browser, settings and keymaps. Exact VSIX versions, source archives and checksums are in [the build manifest](../configs/productivity.json). The build validates package identities before registration and keeps upstream license files. Activation adapters live in [tools/profiles](../tools/profiles). These are engineering tradeoffs based on the package sources and integration tests. They are not a formal security audit or a speed ranking of uninstalled alternatives.

| Capability and alternatives | Selection and reason |
|---|---|
| Squirrel directly or Theia's existing updater | Reuse the MIT desktop updater and [electron-builder](https://github.com/electron-userland/electron-builder) for the existing NSIS feed, scheduled checks, channel selection, download and restart lifecycle. One scheduler avoids duplicated traffic. |
| Universal app or native packages | Separate builds use the matching Electron, Java, Git and language tool payloads. This avoids merging incompatible native trees and shipping both CPUs in every download. Native runner tests cover platform-specific menus and the copied app. |
| [Sync Settings](https://github.com/zokugun/vscode-sync-settings), [Gist sync](https://github.com/shanalikhan/code-settings-sync) or Theia profile transfer | A small adapter uses [jsonc-parser](https://github.com/microsoft/node-jsonc-parser) (MIT), Theia's user directory and extension install command. VS Code storage conventions, command arguments and service credentials are poor defaults for cross-product migration. The adapter preserves comments and backups, reviews conflicts and needs no background process. |
| WakaTime heartbeat libraries or maintained client | The official [VS Code client](https://github.com/wakatime/vscode-wakatime) (BSD-3-Clause) owns heartbeat handling, CLI and account support. The integration defers loading its entry point until explicit user consent. |
| Native markers or inline feedback | [Error Lens](https://github.com/usernamehw/vscode-error-lens) (MIT) reuses diagnostics from Theia without adding language servers. Its decoration density and scope are configurable. |
| GitLens, native SCM or a dedicated history view | Keep SCM, built-in Git and its blame controls. [Git Graph](https://github.com/mhutchie/vscode-git-graph) (MIT) adds local history inspection on demand without a hosted account. It is an older extension, so its webview and Git compatibility need continued testing. Avatar fetching defaults off. The Chefo package removes its anonymous install, update and uninstall reporting hooks. |
| Recent workspaces or project favorites | [Project Manager](https://github.com/alefragnani/vscode-project-manager) (GPLv3) adds named favorites and organization. Its original What's New command stays available without replacing Chefo's startup view. |
| Theia Mini Browser or [Live Server](https://github.com/ritwickdey/vscode-live-server) | Microsoft's [Live Preview](https://github.com/microsoft/vscode-livepreview) (MIT) combines a server, embedded view and refresh. It starts on request and uses a loopback address by default. |
| Timeline or separate snapshots | Timeline needs providers. [Local History](https://github.com/zabel-xyz/local-history) (MIT) provides save-time snapshots independently of Git. Retention and exclusions limit local disk use. Monitor compatibility of this older provider. |
| Handwritten dictionary or maintained checker | [Code Spell Checker](https://github.com/streetsidesoftware/vscode-spell-checker) (GPL-3.0-or-later) supports identifiers and dictionaries. The pinned CommonJS client loads in Theia's extension host. Recheck newer module formats on upgrade. |

The original Project Manager and Code Spell Checker sources ship in the application's licenses/source directory. [Packaging](../scripts/productivity.mjs) shows the manifest and startup changes.
