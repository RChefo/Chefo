# Discord Rich Presence

Open **Welcome → Open Settings → User → Discord Rich Presence**. You can adjust every field and view the local card while **Enabled** is unchecked. The preview uses a labeled sample file if there is no active editor. It reads the artwork from the installed app. Opening this page does not contact Discord.

![Chefo Discord settings with sharing off](discord.png)

## Decide what to share

- **Enabled** connects to the signed-in Windows Discord desktop client. With no other options selected the activity includes the application identity, Chefo text and mascot. Your Discord privacy settings and audience determine who can see it.
- **Show Project** includes the containing workspace folder name. **Show File** includes the active editor's file name with its extension. Neither includes the full path. Names can still reveal sensitive information.
- **Show Language** includes the language label and a matching badge. The badge takes priority over a mode, file or workspace badge. A language added by another extension can use the generic Code badge.
- **Show Elapsed** uses the start time of the sharing session in this window. The timer continues across idle periods. Switching sharing off and back on starts a new session.
- **Show Editing**, **Show Debugging** and **Show Idle** are separate controls. **Idle Minutes** accepts 1 to 120 minutes of inactivity inside Chefo. **Hide When Idle** clears the entire activity and takes precedence over the idle label.
- **Custom Text** replaces the Chefo text in the details line. This is public, literal text, limited to 48 characters. Clearing it restores the default.

All switches start off. Settings persist in the user profile. Project settings cannot grant consent. Chefo never includes file contents, terminal output or repository URLs. Only a foreground window can take over an existing presence. The editor coalesces rapid changes over up to four seconds. Privacy changes bypass that delay. When a connection drops, Chefo tries the available Discord pipes again with a growing delay. Switching **Enabled** off clears the activity and stops discovery. Closing the owning window also clears it.

**Waiting for Discord** means Chefo has no ready connection. Open the desktop app and sign in. **Sharing** means the local client accepted the update. It cannot confirm visibility to another account. The integration uses local IPC without a bot token or a browser login.

## Application identity and artwork

Discord [takes the display name from the registered application](https://docs.discord.com/developers/discord-social-sdk/development-guides/setting-rich-presence). This build uses the Visual Studio Code fallback registration and public HTTPS URLs for the Chefo images. Discord can retrieve the images from this repository. Only predefined asset keys appear in URLs. No user configuration is necessary.

The [manifest](../discord-assets/manifest.json) lists each PNG, exact lowercase key, dimensions, usage and applicable editor language ID. The [generator](../scripts/discord-art.mjs) uses the extension's own mapping. Run `yarn brand`, `yarn build:extensions` and `node scripts/discord-art.mjs` on Windows to regenerate the pack, including the offline preview sprite. The badges are original typographic marks styled for Chefo.

### For the Chefo application owner

1. In the [Discord Developer Portal](https://discord.com/developers/applications), use `chefo_app.png` as the application icon and `invite_cover.png` as the 1024 × 576 invite cover. These are application-level images. Chefo does not send invitations.
2. Upload the other 90 square PNGs as Rich Presence assets. Keep the filenames. Each filename without `.png` is the exact key. The large image is `chefo_ember`. The small image uses a `lang_` key, an activity, `file` or `workspace` in that order, subject to user choices.
3. Set `chefoApplicationId` in [activity.ts](../theia-extensions/discord/src/common/activity.ts) to the public numeric application ID as a string, then rebuild. The extension will switch to the uploaded asset keys and the Chefo display name. No secret is required. Uploading artwork to a different registration cannot change the name on the fallback application.

## Optional live verification

The default test suite never opts in. Only with the explicit permission of the account holder, run `node tests/discord-desktop.cjs --live` with Discord desktop signed in. This briefly publishes a synthetic Demo activity with demo.js, hides the file name, switches sharing off, checks the acknowledgements and restarts with a temporary settings profile. The test reads only transport outcomes. It does not inspect other Discord activity or account details.
