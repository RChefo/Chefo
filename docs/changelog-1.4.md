# Chefo 1.4.0 release notes

This release candidate adds native macOS packages and desktop productivity tools to the Eclipse Theia 1.78 distribution. See the [verification report](verification-1.4.md) before installing.

## Desktop

- The startup window now shows the original seated Ember illustration, desk and laptop. The title, pattern, background, cup and accent marks have been removed. The splash and workbench preload use the same transparent artwork.
- Windows keeps the assisted x64 installer, Start menu and desktop shortcuts, and uninstaller. macOS uses separate Intel and Apple Silicon disk images with an Applications shortcut. Each job selects Git, Java and language tools for the target system.
- The existing updater now schedules checks after opt-in, with interval, channel and Windows background installation controls. macOS prompts for manual installation.
- Existing Material Icon Theme, language tools, Git support, debugger, terminal, AI providers and Discord controls remain bundled. Accounts, API keys and language-specific project runtimes remain separate.

## Coding and projects

- Error Lens displays diagnostics inline. Code Spell Checker adds local spelling diagnostics and dictionary support.
- Project Manager adds favorites and project organization. Its release notes remain accessible by command so the Chefo welcome screen stays in front.
- Git Graph opens commit history on request alongside the built-in Git and blame commands. The package omits upstream install, update and uninstall reporting hooks. Automatic avatar downloads default off.
- Live Preview serves an embedded, automatically refreshed page. Local History keeps save-time snapshots for comparison and recovery.
- The WakaTime client requires user-level opt-in. A workspace cannot grant consent. Tracking can require account setup and a CLI download.

## Personalization and portability

- Chefo Profiles publishes selected categories to a shared folder and reviews individual settings, keybindings, themes and missing extension IDs on the other device.
- Import reads a selected VS Code User directory and the standard extension index. Settings outside the portable list and keybindings with command arguments stay out of the snapshot.
- Existing profile files are backed up before merge. Changing the destination during the final write check prevents replacement. Users choose whether to keep local conflicts or apply the reviewed values.

[Settings guide and alternatives](productivity.md) · [Build instructions](build.md) · [Third-party notices](../NOTICE.md)
