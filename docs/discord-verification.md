# Discord Rich Presence verification

Chefo 1.1.1 Windows x64 release candidate, tested 21 December 2026. **Public release pending.** The desktop client answered the local protocol checks. A rendered Discord profile, a full Discord process restart and the remaining Developer Portal changes still need verification.

## File and cursor behavior

The built-in integration uses Chefo's dedicated application `1584537446610378876`. The requested activity name is **Visual Studio Code**. File, line, project, language image, timer, editing, debugging, idle and other views each require a separate choice. Sharing itself is off on a clean installation.

| Editor action | Expected text and image |
| --- | --- |
| Move down 41 lines from the top of index.ts | Editing index.ts - Line 42 · In Chefo · TypeScript image |
| Move horizontally eight times | No new position sent |
| Click line 39 | Editing index.ts - Line 39 · In Chefo · TypeScript image |
| Open sample.py under Example | Editing sample.py - Line 1 · In Example · Python image |
| Switch tabs 13 times rapidly | Previous line 39 in index.ts, Chefo folder and TypeScript image restored |
| Move to end, then close with another update queued | Line 90 followed by a clear, with no delayed position after closing |

The two text lines never include the language name. The transparent Ember mascot stays in the small image slot. The [local artwork sheet](discord-icons.png) shows the combined images and the [settings screenshot](discord.png) shows the offline sample. These previews cannot establish what another Discord user sees.

## Results from the installed application

The installed desktop test opened a synthetic two-folder workspace and moved the focus with editor keyboard and mouse events. All six navigation steps above passed. Including initial settings, the client acknowledged seven activities and a clear. The test compared the latest submitted title, text lines, elapsed start, hover label and versioned image path with the response from Discord's Windows pipe. No user activity text is logged by the runtime. The elapsed display stayed within two seconds of wall-clock time throughout navigation.

The intervals between acknowledgements were 3,991, 4,094, 4,087, 4,121, 4,240 and 3,987 ms. These are receipt times and include client latency. Ordinary navigation writes are spaced at least 4,100 ms apart. The previous card may remain visible during that interval. A renderer subscription follows the current editor, listens for primary line changes only if permitted and disposes the previous listener on an editor switch. A 160 ms debounce with a 750 ms upper bound combines bursts. The Electron process keeps only the newest pending activity and drops it when sharing stops.

For a separate live privacy check, the same client accepted all four combinations below. Each response kept the expected project, elapsed start, TypeScript image and transparent mascot. Clearing was acknowledged.

| Show File | Show Line | Activity details |
| --- | --- | --- |
| On | On | Editing index.ts - Line 42 |
| Off | On | Editing - Line 42 |
| On | Off | Editing index.ts |
| Off | Off | Editing |

## Artwork and client checks

- The [92-file pack](../discord-assets/manifest.json) contains 84 language or fallback images and eight Chefo assets. The language table covers all 78 distinct language IDs contributed by the bundled plugins. Each key is the filename without its extension. All images are 1024 × 1024 except the 1024 × 576 invite cover.
- The mascot PNG contains 298,442 fully transparent pixels, with no background frame. All 46 exported keys based on the reference artwork were compared against the corresponding upstream samples at 240 px. The largest mean absolute RGB channel difference was 0.64 on a 0–255 scale.
- The full icon cycle ran against the real Discord desktop client before the additive line setting was enabled. The client accepted 101 of 101 updates with the expected activity name, text lines, timer visibility, tooltips and registered transparent `chefo_app` overlay. Discord's media service returned 84 of 84 PNGs byte-for-byte identical to the final [pinned artwork](https://github.com/RChefo/Chefo/tree/f515e00051dcfcd788e290a87d5c3610218306d8/discord-assets). The new cursor cycle used those same assets.
- These tests supplied each language ID through Chefo's compiled activity projection and real transport. They did not open files for all 84 IDs in Monaco. The packaged editor workflows exercised JavaScript, TypeScript, Python, an unknown extension resolved as plain text, two folders, chat, terminal, settings, and a paused Node debug session. The direct test also exercised the generic Code image for an unknown language ID, the workspace and file fallbacks, editing, debugging, idle, custom text and hidden fields.
- Closing only the test pipe caused automatic discovery and republishing on the existing Discord process. A full Discord restart is a separate check. Chefo was restarted with an opt-in test profile and resumed sharing, then cleared on close. A separate profile with sharing disabled stayed off after restart. No real project or chat content was published.
- With a one-minute idle threshold and Hide When Idle enabled, Discord confirmed the idle clear. Input resumed sharing. Switching off then completed the local client clear check within 37 ms. This measures the local response, not propagation to remote viewers. A prior attempt hit a generic Theia restart prompt before sharing was enabled. The complete test passed on a fresh profile. The intermittent prompt was not reproduced.
- The 19 automated tests include all 512 combinations of nine disclosure switches across editing, debugging, idle and a non-editor view. A clock-controlled test injected 1,000 quick cursor and tab updates and checked replacement, privacy revocation and cancellation. Other checks cover user-only preferences, language allowlisting, protocol framing, stale responses and malformed data. The exhaustive combinations are local tests. The live tests exercised individual controls and representative combinations.

## Portal audit and open checks

The public application registry for `1584537446610378876` returned 96 uploads, 65 distinct keys and 31 duplicate entries on 21 December. Eight keys matched, 57 differed from the new exports and 27 were missing. No unexpected names were found. Application icon metadata was unset. The invite cover and the reserved `chefo_ember` artwork are outside the activity card.

The current client uses the six registered Chefo keys for the mascot and non-language images. It uses fixed public image URLs for languages. This avoids showing obsolete portal images but depends on Discord's media proxy and the public GitHub revision. Only allowlisted asset names appear in URLs.

Computer Use denied access to Discord and the browser and there was no connected browser host. The corrected assets were not uploaded through the Developer Portal. Existing uploads were left untouched. The rendered profile, visibility to another account, invite cover, and a Discord quit and relaunch after checking for active calls remain unverified. The public installer release is on hold.

## Reproduction and supporting files

See the [privacy and test guide](discord.md). The offline HTML report includes the interactive preview, per-key results, sources and filters. The CSV and JSON files in the local release candidate include the public registry inventory, client outcomes for synthetic tests and image checksums. The Windows setup executable is unsigned. Its SHA-256 is `14afa19b6083c3ef271eb772e6897b9e0bfaf0674a91c31851e28bbee8e9aa31`.
