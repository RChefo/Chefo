# Chefo notices

Chefo is an independent distribution by RChefo. It is not affiliated with or endorsed by the Eclipse Foundation.
Changes include the workbench, branding, default themes, installer, packaging and update feed.

* Eclipse Theia 1.78.0, EPL-2.0 or GPL-2.0-only WITH Classpath-exception-2.0. See [source](https://github.com/eclipse-theia/theia/tree/d4adb12bed8a8486bcf78a86e885f4edb939dfeb) and licenses/theia. The Chefo build customizes display strings and guards theme picker events with no active selection. The source of these customizations is in applications/electron/product-build.mjs.
* Eclipse Theia IDE, MIT. See [original desktop configuration](https://github.com/eclipse-theia/theia-ide/tree/e85b3df9daabcbf9bd41430a46c81b4a7e629072), LICENSE and the upstream notices below.
* The installer includes Electron and Chromium notices in the program folder, bundled dependency notices in resources/licenses, and extension manifests and accompanying notices under resources/app/plugins.
* Git for Windows MinGit 2.56.1.2 x64 is distributed unmodified. Git is licensed under GPLv2. See resources/git/LICENSE.txt, [Git source](https://github.com/git-for-windows/git/tree/v2.56.1.windows.2), [Git for Windows build scripts](https://github.com/git-for-windows/build-extra), and the corresponding Git source archive on the Chefo release.
* The code for this distribution is available at https://github.com/RChefo/Chefo. Third-party components retain their respective licenses and copyrights.
* Quick Open adapts the input stream in Theia's FileSearchServiceImpl at build time. The corresponding [build adapter](applications/electron/search-build.mjs) and [Rust filter](rust/quick-open) are in this repository. Theia's original copyright and license apply to its code. The Rust 1.94.1 standard library is available under MIT or Apache-2.0 terms with component-specific notices. See [standard library notices](licenses/rust/COPYRIGHT-library.html) and [source](https://github.com/rust-lang/rust/tree/1.94.1/library).

---

## Code intelligence

The Windows distribution includes upstream VSIX packages under `resources/app/language-tools`. The [version and checksum list](configs/language-tools.json) identifies each distribution. Their original licenses and notices remain with the extensions. Additional Bash Language Server, Svelte and shfmt notices are in `resources/licenses/languages`. The Chefo adapter uses npm dependencies listed in its package lock and THIRD-PARTY.txt.

The formatter bundle includes [Rustfmt, cargo-fmt and the matching Rust compiler driver](https://github.com/rust-lang/rust/tree/1.100.1). MIT, Apache and included component notices are in `resources/native/rustfmt/notices`. Chefo's build-time signature help guard handles empty results from Theia plugin language providers in applications/electron/product-build.mjs.

The EPL-2.0 sources for the unmodified Red Hat XML extension and server are available from [vscode-xml 0.31.0](https://github.com/redhat-developer/vscode-xml/tree/0.31.0) and [Eclipse LemMinX](https://github.com/eclipse-lemminx/lemminx). The Windows build also ships [LLVM clangd](https://github.com/llvm/llvm-project/tree/llvmorg-23.1.0), [Go](https://go.dev/dl/), [gopls](https://github.com/golang/tools/tree/gopls/v0.25.0/gopls) and [shfmt](https://github.com/mvdan/sh/tree/v3.15.0). See the corresponding licenses under `resources/native`, gopls-notices.txt and the additional notices above. Product and language names remain the property of their respective owners.

## Material Icon Theme

Chefo includes [Material Icon Theme 5.41.0](https://github.com/material-extensions/vscode-material-icon-theme/tree/v5.41.0) by Material Extensions. Copyright (c) 2025 Material Extensions. The unmodified upstream VSIX contents, including the [MIT license](licenses/material-icon-theme.txt), are bundled in `resources/app/icon-themes/PKief.material-icon-theme/extension`. Individual marks remain the property of their owners. Theia loads the extension as a system plugin. Chefo adapts the host selector and breadcrumb behavior in `theia-extensions/product/src/browser/material-theme-adapter.ts`.

## Discord artwork

Chefo's Rich Presence includes artwork by [ChakornK](https://github.com/ChakornK/vscode-rpc), [Catppuccin Icons](https://github.com/catppuccin/vscode-icons), [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme), [vscode-icons](https://github.com/vscode-icons/vscode-icons) and [Bootstrap Icons](https://icons.getbootstrap.com/), distributed under their MIT licenses. The [manifest](discord-assets/manifest.json) identifies the images, the source for each technology mark and the associated library license. [Notices and license texts](discord-assets/licenses) are also installed in `resources/licenses/discord`. Technology trademarks and marks remain the property of their respective owners. Their use identifies editor modes and does not imply endorsement.

# Notices for Eclipse Theia

This content is produced and maintained by the Eclipse Theia project.

* Project home: https://projects.eclipse.org/projects/ecd.theia

## Trademarks

Eclipse Theia is a trademark of the Eclipse Foundation.

## Copyright

All content is the property of the respective authors or their employers. For
more information regarding authorship of content, please consult the listed
source code repository logs.

## Declared Project Licenses

This program and the accompanying materials are made available under the terms
of the MIT License which is available at https://opensource.org/license/mit/.

SPDX-License-Identifier: MIT

## Source Code

The project maintains the following source code repositories:

* https://github.com/eclipse/theia-generator-plugin
* https://github.com/eclipse/theia-yeoman-plugin
* https://github.com/eclipse/theia-plugin-packager
* https://github.com/eclipse/theia-cpp-extension
* https://github.com/eclipse/theia-python-extension
* https://github.com/eclipse/theia-java-extension

## Third-party Content

This project leverages the following third party content.

chalk (2.4.1)

* License: MIT
* Project: https://github.com/chalk/chalk
* Source: https://github.com/chalk/chalk

code copied from project cortex-debug (0.1.21)

* License: MIT

Code copied from project Microsoft/vscode (1.31.0)

* License: MIT

Code copied from project Microsoft/vscode (1.32.3)

* License: MIT
* Project: https://code.visualstudio.com/
* Source: https://github.com/Microsoft/vscode

Code copied from project Microsoft/vscode (1.33.1)

* License: MIT

code copied from project microsoft/vscode (1.33.1)

* License: MIT

Code copied from VSCode (n/a)

* License: MIT

Copied code from project VSCode (n/a)

* License: MIT

CSS copied from VS Code (n/a)

* License: MIT

dugite (1.52.0)

* License: MIT

Electron (3.1.7)

* License: BSD-2-Clause AND BSD-3-Clause AND (MIT OR GPL-2.0) AND Apache-2.0
   AND (BSD-2-Clause OR MIT OR Apache-2.0) AND ISC AND MIT AND X11 AND
   BSD-2-Clause-FreeBSD AND Public-Domain AND Unlicense AND MPL-2.0 AND
   (BSD-3-Clause OR MPL-2.0) AND CC-BY-3.0 AND (AFL-2.0
* Project: https://electronjs.org/
* Source: https://github.com/electron/electron

electron@2.0.14 (2.0.14)

* License: MIT AND BSD-2-Clause AND Apache-2.0 AND (AFL-2.1 OR BSD-3-Clause)
   AND BSD-3-Clause AND ISC AND X11 AND Public-Domain AND (GPL-2.0 OR MIT) AND
   Unlicense AND IJG AND ICU AND UNICODE-TOU AND NTP AND (MIT OR BSD-3-Clause)
   AND Libpng AND MPL-2.0 AND LGPL-2.1+
* Project: https://github.com/electron/electron
* Source: https://github.com/electron/electron/releases/tag/v2.0.14

getmac (1.4.6)

* License: MIT
* Project: https://github.com/bevry/getmac
* Source: https://github.com/bevry/getmac

GH-3397: Implemented the HTTP-based authentication for Git in Electron. (n/a)

* License: MIT

glob promise (3.4.0)

* License: ISC
* Project: https://github.com/ahmadnassri/glob-promise
* Source: https://github.com/ahmadnassri/glob-promise

Icon configure-inverse.svg (n/a)

* License: MIT
* Project: https://github.com/Microsoft/vscode
* Source:
   https://github.com/Microsoft/vscode/blob/master/src/vs/workbench/contrib/tasks/common/media/configure-inverse.svg#L1

libffmpeg (FFmpeg) Delivered with Electron (3.1.7)

* License: LGPL-2.1+

long.js (3.2.0)

* License: Apache-2.0

micromatch (3.1.10)

* License: MIT
* Project: https://github.com/micromatch/micromatch
* Source: https://github.com/micromatch/micromatch

monaco-typescript (2.3.0)

* License: MIT
* Project: https://github.com/Microsoft/monaco-typescript
* Source: https://github.com/Microsoft/monaco-typescript.git

native-keymap (1.2.5)

* License: Pending
* Project: https://github.com/Microsoft/node-native-keymap
* Source: https://github.com/Microsoft/node-native-keymap

node-oniguruma (n/a)

* License: BSD-2-Clause AND GPL-2.0 WITH Autoconf-exception-2.0 AND
   GPL-2.0-or-later WITH libtool-exception AND X11 AND MIT AND Public-Domain

node.js dependencies for Theia (n/a)

* License: MIT AND BSD-3-Clause AND ISC AND Apache-2.0 AND BSD-2-Clause AND
   Zlib AND X11 AND (BSD-3-Clause OR AFL-2.1) AND CC-By-4.0 AND CC-by-2.5-SA AND
   CC0-1.0 AND (BSD-3-Clause OR MPL-2.0) AND Unlicense AND (MIT OR GPL-3.0) AND
   (MIT OR GPL-2.0) AND (Apache-2.0 OR

ps-list (5.0.1)

* License: MIT
* Project: https://github.com/sindresorhus/ps-list
* Source: https://github.com/sindresorhus/ps-list

read-pkg (4.0.1)

* License: MIT
* Project: https://github.com/sindresorhus/read-pkg
* Source: https://github.com/sindresorhus/read-pkg

regular expressions and helper function copied from microsoft/vscode (1.33.1)

* License: MIT

requestretry (3.1.0)

* License: MIT
* Project: https://github.com/FGRibreau/node-request-retry
* Source: https://github.com/FGRibreau/node-request-retry

rimraf (2.6.2)

* License: ISC

textmate/tcl.tmbundle (n/a)

* License: LicenseRef-Php_Tmbundle

theia npm node (n/a)

* License: BSD-2-Clause OR (MIT OR Apache-2.0) AND (AFL-2.1 OR BSD-3-Clause)
   AND Apache-2.0 AND Artistic-2.0 AND BSD-3-Clause AND (BSD-3-Clause OR MIT)
   AND MPL-2.0 AND CC0-1.0 AND CC-BY-3.0 AND CC-BY-4.0 AND CC-BY-SA-2.5 AND
   GPL-2.0 WITH Autoconf-ex

theia-cpp-extension npm node (n/a)

* License: BSD-2-Clause OR (MIT OR Apache-2.0) AND MIT AND BSD-3-Clause AND
   Zlib AND (MIT OR GPL-3.0) AND OFL-1.1 AND Apache-2.0 AND CC0-1.0 AND
   CC-BY-3.0 AND ISC AND MPL-2.0 AND License-Ref-Public-Domain AND BSL-1.0 AND
   (AFL-2.1 OR BSD-3.0) AND Unlicense AND Artist

tslint (5.10.0)

* License: Apache-2.0 AND MIT
* Project: http://palantir.github.io/tslint/
* Source: https://github.com/palantir/tslint

typefox/monaco-language-client (0.5.0)

* License: MIT

typescript-formatter (7.2.2)

* License: MIT
* Project: https://github.com/vvakame/typescript-formatter
* Source: https://github.com/vvakame/typescript-formatter

VS Code (1.33.0)

* License: MIT

vscode (1.26.0)

* License: MIT AND LicenseRef-Php_Tmbundle

vscode (1.26.0)

* License: MIT

vscode (1.31.0)

* License: MIT

vscode-debugadapter-node (n/a)

* License: MIT

vscode-java (0.36.0)

* License: EPL-1.0

vscode-java (0.44.0)

* License: EPL-1.0

vscode-java-debug (0.15.0)

* License: MIT

when (3.7.8)

* License: MIT
* Project: https://github.com/cujojs/when
* Source: https://github.com/cujojs/when

wjordan/browser-path SHA6719d19077b1454bff8b802f9be79cb1b69ebe7e (n/a)

* License: MIT

xterm.js (3.9.1)

* License: MIT
* Project: https://xtermjs.org/
* Source: https://github.com/xtermjs/xterm.js

yargs (12.0.1)

* License: MIT
* Project: http://yargs.js.org/
* Source: https://github.com/yargs/yargs

yeoman environment (2.3.0)

* License: BSD-2-Clause AND BSD-3-Clause
* Project: https://github.com/yeoman/environment
* Source: https://github.com/yeoman/environment

yeoman generator (3.0.0)

* License: BSD-2-Clause AND BSD-3-Clause
* Project: http://yeoman.io
* Source: https://github.com/yeoman/generator

yeoman-generator (2.0)

* License: BSD-2-Clause
* Project: http://yeoman.io/
* Source: https://github.com/yeoman/generator

yosay (2.0.2)

* License: BSD-2-Clause
* Project: https://github.com/yeoman/yosay
* Source: https://github.com/yeoman/yosay

## Cryptography

Content may contain encryption software. The country in which you are currently
may have restrictions on the import, possession, and use, and/or re-export to
another country, of encryption software. BEFORE using any encryption software,
please check the country's laws, regulations and policies concerning the import,
possession, or use, and re-export of encryption software, to see if this is
permitted.


## Electron

NOTICE:

Please note Electron combines Chromium and Node.js into a single runtime.
While Electron, Chromium and Node.js are generally licensed under very
permissive MIT and BSD-3-Clause licenses, both Electron and Chromium distribute
FFmpeg.  While FFmpeg is under the LGPL-2.1-or-later license it incorporates
several optional parts and optimizations that are covered by the
GPL-2.0-or-later.  We understand both Electron and Chromium do not distribute
versions of FFmpeg with GPL content enabled; however, FFmpeg may be configured
enabled to work with proprietary codecs.  It is our understanding these
proprietary codecs may be patented; and as a result, may be subject to
licensing fees.

We strongly recommend downstream consumers verify the type of FFmpeg support
configured and modify as required.  More information on instructions to verify
can be found here
https://electronjs.org/docs/development/upgrading-chromium#verify-ffmpeg-support

### Chefo 1.4 desktop additions

Chefo distributes Error Lens (MIT), Live Preview (MIT), Git Graph (MIT),
Local History by xyz (MIT), Project Manager and Code Spell Checker (GPLv3),
and WakaTime (BSD). Their upstream notices remain in the extension folders.
Chefo adds activation controls to selected manifests and entry points.
See configs/productivity.json and scripts/productivity.mjs for exact versions,
source locations and changes. Source archives for Project Manager and Code
Spell Checker accompany the application under licenses/source. The profiles
adapter uses Microsoft's jsonc-parser (MIT), with its original license.
macOS distributions include Git from desktop/dugite-native (Git, GPLv2).
https://github.com/desktop/dugite-native/releases/tag/v2.56.1-1
