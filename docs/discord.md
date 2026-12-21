# Discord Rich Presence

Open **Welcome → Open Settings → User → Discord Rich Presence**. You can adjust every field and view the local card while **Enabled** is unchecked. The preview uses a labeled sample file if there is no active editor. It reads the artwork from the installed app. Opening this page does not contact Discord.

![Chefo Discord settings with sharing off](discord.png)

## Decide what to share

- **Enabled** connects to the signed-in Discord desktop client. Windows uses named pipes and macOS uses the local Discord IPC socket. Live macOS account behavior still needs verification. With no other options selected the activity includes the Visual Studio Code title, Chefo text, generic file icon and mascot. Your Discord privacy settings and audience determine who can see it.
- **Show Project** includes the containing workspace folder name. **Show File** includes the active editor's file name with its extension. Neither includes the full path. Names can still reveal sensitive information.
- **Show Line** adds the primary cursor’s one-based line number. It is independent of **Show File**. Neither columns nor selected text are shared. It turns off automatically for non-editor views.
- **Show Language** uses the active language's icon as the large image. No language name is added to either text line or the image tooltip. The small overlay is the transparent Ember mascot. Without a shared language, the large image represents a shared activity, file or workspace. A language added by another extension can use the generic Code symbol.
- **Show Elapsed** uses the start time of the sharing session in this window. The timer continues across idle periods. Switching sharing off and back on starts a new session.
- **Show Editing**, **Show Debugging** and **Show Idle** are separate controls. **Idle Minutes** accepts 1 to 120 minutes of inactivity inside Chefo. **Hide When Idle** clears the entire activity and takes precedence over the idle label.
- **Show Views** identifies AI Chat, Terminal, Settings and other common panels using fixed labels. Editor names and language icons disappear on leaving the editor. An unrecognized view can show “Browsing Chefo”.
- **Custom Text** appends a note to the first line. This is public, literal text, limited to 48 characters. Clearing it restores the default.

With editing, file, line and project enabled, a cursor on line 42 in `index.ts` in the Chefo folder shows **Editing index.ts - Line 42** above **In Chefo**. Switching to a Python file under Example changes both lines and, if permitted, the main image. Hiding the project replaces the second line with **In Chefo**. In a multi-root workspace the active file determines the folder. A view without an active file can use the workspace name.

All switches start off. Settings persist in the user profile. Project settings cannot grant consent. Chefo never includes file contents, terminal output or repository URLs. Only a foreground window can take over an existing presence. The active editor supplies cursor, language and focus events. Chefo combines quick changes for 160 ms with a maximum 750 ms interval during sustained movement. The desktop transport sends only the most recent navigation state, at least 4.1 seconds apart. A previous position can remain visible during this interval. Switching tabs or moving the cursor does not restart elapsed time. Privacy changes bypass that delay. When a connection drops, Chefo tries the available Discord pipes again with a growing delay. Switching **Enabled** off clears the activity and stops discovery. Closing the owning window also clears it.

**Waiting for Discord** means Chefo has no ready connection. Open the desktop app and sign in. **Sharing** means the local client accepted the update. It cannot confirm visibility to another account. The integration uses local IPC without a bot token or a browser login.

## Application identity and artwork

The registration is Chefo, public ID `1584537446610378876`. The activity sets its [display name](https://docs.discord.com/developers/discord-social-sdk/development-guides/setting-rich-presence) to **Visual Studio Code**. No other application registration or credentials are used. The activity uses the transparent `chefo_app` key for the small mascot overlay. The circular `chefo_ember` artwork is reserved and does not appear on this card.

The [manifest](../discord-assets/manifest.json) maps each editor mode to a file. Its filename without the extension is the exact asset key. Because some portal images are missing or outdated, language images use Discord's external image support. Chefo sends a static URL under [this pinned artwork revision](https://github.com/RChefo/Chefo/tree/f515e00051dcfcd788e290a87d5c3610218306d8/discord-assets) ending in the key and `.png`. Discord retrieves that PNG from GitHub. A future portal change alone will not switch the language images to portal hosting. The integration never uses a local path or arbitrary language ID in an image URL, and the preview uses only bundled images.

The pack uses 46 keys from the [original Discord icon artwork](https://github.com/ChakornK/vscode-rpc/tree/4ea709c2aa7b31f8578c780ed734ceaa1f2455e4/assets). Full-size exports preserve the author's tinted backgrounds. [Catppuccin Mocha](https://github.com/catppuccin/vscode-icons) supplies 27 more keys, [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme) seven, [vscode-icons](https://github.com/vscode-icons/vscode-icons) two, and [Bootstrap Icons](https://icons.getbootstrap.com/) two generic symbols. Related modes share artwork while retaining distinct keys. The additional icons are scaled by visible bounds with a dark field, except for the navy Visual Basic mark on light blue. See [sources](../brand/languages/sources.json) and [license notices](../discord-assets/licenses). Individual logos and trademarks belong to their respective owners.

### For maintainers

- Set `chefo_app.png` as the application icon and `invite_cover.png` as the 1024 × 576 invite cover. Uploading them as ordinary Rich Presence keys does not set these application properties.
- The current layout uses the registered `chefo_app` PNG and the `editing`, `debugging`, `idle`, `file` and `workspace` keys. All the `lang_` files can also be uploaded without renaming. Check for duplicate keys before changing the registration. Chefo does not send invites.
- Normal builds use the checked-in PNG and SVG sources. Run `yarn build:extensions`, `yarn brand` and `node scripts/discord-art.mjs` to regenerate the pack and offline sprite.
- To reimport originals, prepare a separate directory with `pdfjs-dist@5.4.624`, `@napi-rs/canvas@0.1.88` and `bootstrap-icons@1.13.1` in its node_modules. Extract ChakornK/vscode-rpc commit `4ea709c2aa7b31f8578c780ed734ceaa1f2455e4` to `rpc/` and the respective VSIX release archives into `catppuccin/` (1.26.0), `material/` (5.41.0) and `vscode-icons/` (13.0.0). Keep each archive's `extension/` directory. Run `node scripts/import-discord-icons.mjs PATH_TO_DIRECTORY` after compiling the extensions, then regenerate the pack. The manifest lists original artboards and theme paths.
- Run `node tests/discord-assets.mjs` for a read-only comparison of the public asset registry and Discord CDN against the local manifest. Check the [verification report](discord-verification.md) before publishing an installer.

Run `node scripts/discord-sheet.mjs` to regenerate the [64 px icon review](discord-icons.png). The sheet shows local mockups of the large image and transparent overlay together.

## Optional live verification

The default test suite never opts in. Only with the explicit permission of the account holder, run `node tests/discord-desktop.cjs --live` with Discord desktop signed in. This briefly publishes a synthetic Demo activity with demo.js, hides the project name, switches sharing off, checks the acknowledgements and restarts with a temporary settings profile. The test reads only transport outcomes. It does not inspect other Discord activity or account details. The optional `--matrix --background` flags also exercise field removal, idle clearing and resuming. The separate `node tests/discord-workflows.cjs --live --restart` command checks two synthetic projects, file changes, a running Node debug session, shutdown and restart. Add `--cursor` to run the keyboard, mouse and rapid tab tests instead. These use an isolated synthetic file called index.ts. The opt-in diagnostic channel reports a boolean comparison with the actual client response and never emits activity text.

For direct real-client protocol checks, refresh the registry report first. Use `node tests/discord-client.cjs --brief-live` for status keys, `--reconnect-live` for a dropped test connection, `--line-live` for all four file and line combinations or `--full-live` for the language matrix. These commands are opt-in, publish synthetic activity, and require the account holder's permission. Protocol acknowledgements alone cannot establish how Discord renders the card.

After the full and line visibility runs, `node tests/discord-media.mjs` downloads only the expected public images from Discord's media proxy. It compares them to the 1024 × 1024 originals and checks the accepted application name and overlay ID. Use `node scripts/discord-report.mjs` to produce an offline HTML report and a CSV in the artifacts folder.
