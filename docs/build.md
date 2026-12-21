# Building the Chefo desktop apps

## Quick Open build dependency

On Windows and both Mac architectures install Rust through rustup before building the backend. From the repository root run `rustup toolchain install 1.94.1 --profile minimal --component rustfmt,clippy --target wasm32-unknown-unknown` and `rustup override set 1.94.1` for this checkout. Avoid exporting a build-only toolchain into installed desktop tests. The published 1.4.0 tag predates this change. The installed IDE does not require rustup or Cargo.

The backend build compiles [the filter](../rust/quick-open) offline using its checked-in Cargo lockfile and embeds the WebAssembly bytes in the backend. Keep the standard library notices in `licenses/rust` aligned with the build toolchain. Use `yarn test:search` for the Rust unit and differential tests, then `yarn bench:search` with a populated framework checkout. See [the architecture audit](rust-architecture.md) for the methodology, recovery switch and remaining candidates.

## Windows x64

For normal use, download the [desktop installer](https://github.com/RChefo/Chefo/releases). The steps here are for developers.

## Requirements

Use Node.js 24, Yarn Classic 1.22.22, Python 3 and Visual Studio 2022 C++ build tools with the Windows SDK and the v143 x64 Spectre-mitigated libraries. Check for the Spectre component even if Visual Studio is already installed. The Windows certificate module needs it. Enable long file paths for your build environment if needed, or use a short source directory.

The build downloads packages, the Electron distribution, Git for Windows, Open VSX extensions and Windows installer tooling. Git for Windows is checked against the SHA-256 digest in `scripts/git.ps1`. The framework checkout is provided for source inspection. It is not linked over the pinned runtime packages.

```powershell
git clone --recurse-submodules --shallow-submodules https://github.com/RChefo/Chefo.git
Set-Location Chefo
yarn install --frozen-lockfile
yarn prepare:desktop
yarn build
yarn dist
yarn test
yarn test:desktop
yarn test:discord
yarn test:material
yarn test:material --projects
```

The build fetches the pinned [Material Icon Theme VSIX](https://github.com/material-extensions/vscode-material-icon-theme/releases/tag/v5.41.0). The VSIX digest is checked before extraction by `yarn fetch:material`, which runs at build time. The Windows build uses the system `tar` command. See [Material Icon Theme verification](material-icons.md) for test coverage.

`yarn test` checks the transport against simulated Discord pipes and compares the asset manifest to the installed language contributions. `yarn test:discord` runs the offline profile and restart test in the packaged IDE. See [Discord Rich Presence](discord.md) for the separate, opt-in desktop client check.

The production command bundles frontend, backend and Electron main with esbuild and creates `licenses/THIRD-PARTY.txt`. Packaging includes those notices, Electron and Chromium licenses, the framework license texts, native modules and the Windows Git distribution. The tests compare the plugins against [the shipped versions](../configs/extensions.json). The NSIS installer, block map and updater manifest are under `applications/electron/dist`. Packaging does not publish anything.

Use `yarn pack:dir` for a local unpacked build. Use `yarn start` to run from built sources. If the native module cache is stale, use Theia's rebuild commands to revert the Electron modules before rebuilding. Run `yarn brand` to regenerate the installer art independently.

## Testing the installed program

Use an isolated Windows account without an existing Chefo installation or Chefo shortcuts. The installer test refuses to replace them. Keep Chefo closed before the test. The debug fixture uses an installed Node.js runtime. The desktop test creates a temporary project and an isolated settings profile.

```powershell
.\tests\install.ps1 Install
$env:CHEFO_EXE = "$env:LOCALAPPDATA\Programs\Chefo\Chefo.exe"
yarn test:desktop
.\tests\install.ps1 Uninstall
```

Review screenshots in `artifacts` and check for clipped labels, badge overlap, missing glyphs, broken focus indicators, and editor and status bar contrast. The test opens a local Git repository and starts a debugger in the generated fixture. No third-party AI credentials are required.

For a matched startup comparison, build the corresponding Theia IDE 1.78.0 desktop application in a separate directory. Run `node tests/startup.cjs PATH_TO_THEIA_IDE_APPLICATIONS_ELECTRON`. It alternates launch order and measures five fresh-profile starts per product through the first visible welcome widget.

## Release files

Publish the installer, its matching block map, `latest.yml`, SHA-256 checksums and the source archive matching the bundled Git version together. Keep the installer filename identical to the updater manifest. The GitHub release tag must match the product version prefixed by v. Code signing requires a separately authorized Windows signing certificate.

## Language services

The x64 Windows build runs `yarn fetch:languages` before the frontend is compiled. This step downloads the exact [language tool pins](../configs/language-tools.json) into the ignored vendor directory and checks every archive. It uses the pinned Go SDK to build gopls v0.25.0 with Go checksum verification, installs the adapter's lockfile with npm lifecycle scripts disabled, and assembles third-party notices. This is a build-host operation. A release build needs internet access on a fresh build host, Node 24, npm, Windows tar, and sufficient disk space for the expanded SDK and VSIX archives. Use a clean checkout or an empty vendor staging directory when changing the tool list.

After packaging, run `yarn test`. With the guarded installation test complete, set `CHEFO_EXE` to the installed executable and run `yarn test:languages`. This opens four isolated language profiles and two configuration profiles, exercises the real editor through its own input and suggestion controllers and queries the plugin API. The synthetic probe is injected only by the test command. It is excluded from the shipped plugins. Results are in `artifacts/installed.json`. Generate the compatibility matrix with `node tests/language-report.cjs`. Run `node tests/installed-integrity.cjs` to compare all payload files using SHA-256. Review negative cases, stale diagnostics, errors and differences in runtime discovery before release.

## macOS on Apple Silicon and Intel

Use a clean checkout per architecture with the matching Node 24, Yarn 1.22.22 and Xcode toolchain. Run these commands on the target Mac, or dispatch [Native macOS](../.github/workflows/mac.yml) with compile_only turned off.

```sh
yarn install --frozen-lockfile
node scripts/mac-plugins.mjs
yarn build
node scripts/package-mac.mjs
export EXPECT_ARCH="$(node -p 'process.arch')"
bash tests/mac-installed.sh
```

The package script builds an icon set, packs Chefo.app, checks the local ad hoc signature and architecture, and generates a DMG. No signing account is used. The test verifies and mounts the image, copies the application to a temporary Applications folder and checks the copy. This does not simulate Gatekeeper quarantine on a downloaded image. Use disposable test machines. The production team needs its own Apple Developer ID signing and notarization process before enabling unattended Mac updates.

To rerun the tests against exactly the same disk image, dispatch [Verify existing Chefo disk images](../.github/workflows/verify-mac.yml) with the Native macOS run ID and matching CPU. Dispatch from the same branch at the original commit or a descendant. The test prints a SHA-256 digest and verifies the copied app's signature again after the language tools have run. Native macOS can build either architecture separately and supports a second Apple Silicon runner pool when capacity is limited.

## Additional installed checks

On Windows, set CHEFO_EXE to the installed Chefo.exe and run `yarn test:productivity`, `node tests/installed-integrity.cjs`, `node tests/languages-desktop.cjs --migration`, `node tests/languages-desktop.cjs --switches` and `yarn test:languages`. Run from the checked-out Git repository. The migration fixture supplies a synthetic folder selection to Electron and refuses to run if the test home is not isolated. The desktop fixtures use isolated profiles, temporary workspaces and local test content. The productivity test opens a loopback preview server and reads a shallow copy of the current commit. No WakaTime or Discord account is needed for these tests. The integrity test also needs the unpacked Windows packaging output. The Windows tests and their expected paths should be run on Windows.
