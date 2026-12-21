# Material icons on Windows

Chefo uses the [upstream Material Icon Theme 5.41.0](https://github.com/material-extensions/vscode-material-icon-theme/releases/tag/v5.41.0) VSIX. The installer ships its code, settings, commands and SVGs, including the [MIT license](../licenses/material-icon-theme.txt). Chefo gives each profile a writable versioned copy so upstream settings can regenerate icons without writing into Program Files. Theia's theme adapter resolves parent paths, case, punctuation, filename precedence and folder breadcrumbs.

![Explorer and editor on Windows](material-icons.png)

## Change icons

In Settings, search for `workbench.iconTheme`. Choose `material-icon-theme`, `vs-seti`, or `none`. Search for `material-icon-theme` for the extension's own settings, including file and folder associations, folder style, pack, saturation and opacity. Existing selections take precedence over the application default.

## Installed test results for 1.2.0 x64

The renderer audit compared all 13,403 base associations with the installed theme. These comprised 2,158 filenames, 1,393 extensions, 4,694 collapsed and 4,694 expanded folder names, and 200 language IDs. The manifest also includes light overrides. All 1,261 referenced SVGs decoded. This is a programmatic mapping and rendering check. The following workflows received separate visual or interaction checks.

* Created, renamed and moved files between two project roots with an editor open. Checked Explorer, tab and breadcrumb updates, extension changes, path-specific associations, renamed folders and unknown files and directories.
* Switched to Seti, disabled icons and returned to Material. Changed file, glob and folder associations, disclosure controls, classic folders, colors, saturation, opacity, React pack and a Rust clone in a running session.
* Exercised the desktop smoke suite, debugger, terminal, private Discord settings, installation, shortcuts and uninstall. No renderer errors were observed in the theme run.

Five alternating pairs on one Windows machine gave median welcome times of 4,183 ms for 1.1.1 and 4,474 ms for 1.2.0. Extension readiness was 4,460 and 4,500 ms respectively. The welcome difference of 291 ms warrants tracking. These samples cannot rule out performance regressions on other machines or in larger projects.

Use `yarn test`, then set `CHEFO_EXE` to the installed executable and run `yarn test:material` and `node tests/material-desktop.cjs --projects`. For timing comparisons pass a previous executable to `node tests/material-startup.cjs`. Tests use separate profiles and synthetic projects.
