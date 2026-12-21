$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot '..\vendor'
$zip = Join-Path $root 'MinGit.zip'
$target = Join-Path $root 'MinGit'
New-Item -ItemType Directory -Path $target -Force | Out-Null
$expected = 'e9a9cad9be796c049d2bf709aadb728d85615011675b8e0c67548bda66f30d28'
if (!(Test-Path $zip) -or (Get-FileHash $zip).Hash -ne $expected) {
    curl.exe -fLsS --retry 3 https://github.com/git-for-windows/git/releases/download/v2.56.1.windows.2/MinGit-2.56.1.2-64-bit.zip -o $zip
}
if ((Get-FileHash $zip).Hash -ne $expected) { throw 'MinGit checksum mismatch' }
& "$env:SystemRoot\System32\tar.exe" -xf $zip -C $target
if ($LASTEXITCODE) { throw 'MinGit extraction failed' }
& (Join-Path $target 'cmd\git.exe') --version
