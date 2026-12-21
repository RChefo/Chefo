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
test -x "$resources/app/language-tools/golang.go/extension/bin/vscgo"
"$resources/native/go/bin/go" version -m "$resources/app/language-tools/golang.go/extension/bin/vscgo"
"$resources/native/rustfmt/bin/rustfmt" --version
printf 'fn main(){let x=10;}\n' | "$resources/native/rustfmt/bin/rustfmt" --emit stdout | grep -F 'let x = 10;'
"$resources/native/clangd_23.1.0/bin/clangd" --version
status=0
stamp="$base/pre-launch"
touch "$stamp"
find "$app" -type f -print | LC_ALL=C sort > "$base/pre-launch-files"
node tests/mac-desktop.cjs || status=1
CHEFO_LAUNCH_ROUNDS=${CHEFO_LAUNCH_ROUNDS:-3} node tests/search-desktop.cjs || status=1
CHEFO_REPORT=mac-productivity node tests/languages-desktop.cjs --features || status=1
CHEFO_REPORT=mac-languages node tests/languages-desktop.cjs javascript typescript python go rust c html json css lua || status=1
find "$app" -type f -print | LC_ALL=C sort > "$base/post-launch-files"
diff -U0 "$base/pre-launch-files" "$base/post-launch-files" | head -60 || true
find "$app" -type f -newer "$stamp" | head -50 || true
codesign --verify --deep --strict --verbose=3 "$app" || status=1
exit "$status"
