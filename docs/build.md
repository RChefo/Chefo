# Build Chefo on Windows x64

For normal use, download the [Windows installer](https://github.com/RChefo/Chefo/releases/latest). The steps here are for developers.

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
