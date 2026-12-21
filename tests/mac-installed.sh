#!/bin/bash
# SPDX-License-Identifier: MIT
set -euo pipefail
mkdir -p artifacts
exec > >(tee artifacts/mac-install.log) 2>&1
dmg=$(find applications/electron/dist -maxdepth 1 -name '*.dmg' -print -quit)
test -n "$dmg"
base=$(mktemp -d)
mount="$base/volume"
mkdir "$mount" "$base/Applications"
hdiutil verify "$dmg"
hdiutil attach -nobrowse -readonly -mountpoint "$mount" "$dmg"
test -L "$mount/Applications"
ditto "$mount/Chefo.app" "$base/Applications/Chefo.app"
hdiutil detach "$mount"
app="$base/Applications/Chefo.app"
codesign --verify --deep --strict "$app"
export CHEFO_EXE="$app/Contents/MacOS/Chefo"
resources="$app/Contents/Resources"
file "$CHEFO_EXE"
"$resources/git/bin/git" --version
"$resources/native/go/bin/go" version
"$resources/native/bin/gopls" version
"$resources/native/rustfmt/bin/rustfmt" --version
"$resources/native/clangd_23.1.0/bin/clangd" --version
status=0
node tests/mac-desktop.cjs || status=1
CHEFO_REPORT=mac-productivity node tests/languages-desktop.cjs --features || status=1
CHEFO_REPORT=mac-languages node tests/languages-desktop.cjs javascript typescript python go rust c html json css || status=1
codesign --verify --deep --strict "$app" || status=1
exit "$status"
