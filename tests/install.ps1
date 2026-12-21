# Use on an empty per-user install profile. Refuse to overwrite an existing install.
param([ValidateSet('Install', 'Uninstall')][string]$Action = 'Install', [switch]$SearchCandidate)
$ErrorActionPreference = 'Stop'
$dist = Join-Path $PSScriptRoot '..\applications\electron\dist'
if ($SearchCandidate) { $dist = Join-Path $dist 'rust' }
$target = Join-Path $env:LOCALAPPDATA 'Programs\Chefo'
$exe = Join-Path $target 'Chefo.exe'
$links = @([Environment]::GetFolderPath('DesktopDirectory'), [Environment]::GetFolderPath('Programs')) |
    ForEach-Object { Join-Path $_ 'Chefo.lnk' }
$version = (Get-Content (Join-Path $PSScriptRoot '..\package.json') -Raw | ConvertFrom-Json).version
function Get-ChefoRegistration {
    Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue |
        Where-Object { $_.DisplayName -eq 'Chefo' -or $_.DisplayName -like 'Chefo 1.*' }
}
$marker = Join-Path $PSScriptRoot '..\artifacts\installer-test.txt'
if ($Action -eq 'Install') {
    if ((Get-ChefoRegistration) -or (Test-Path -LiteralPath $target) -or ($links | Where-Object { Test-Path $_ })) {
        throw 'Use a test account without an existing Chefo install or shortcuts.'
    }
    $file = Join-Path $dist "Chefo-Setup-$version-x64.exe"
    $result = Start-Process -FilePath $file -ArgumentList '/S','/currentuser' -WindowStyle Hidden -Wait -PassThru
    if ($result.ExitCode -ne 0) { throw "Installer exited $($result.ExitCode)" }
    if (!(Test-Path -LiteralPath $exe)) { throw "No executable at $exe" }
    New-Item -ItemType Directory -Force -Path (Split-Path $marker) | Out-Null
    (Get-FileHash $exe).Hash | Set-Content $marker
    $entry = Get-ChefoRegistration
    if ($entry.DisplayVersion -ne $version) { throw 'Installed version mismatch' }
    $shell = New-Object -ComObject WScript.Shell
    foreach ($link in $links) {
        if (!(Test-Path $link) -or $shell.CreateShortcut($link).TargetPath -ne $exe) { throw "Invalid shortcut $link" }
        Write-Output "Verified $link"
    }
    Write-Output "Installed $exe"
} else {
    if (!(Test-Path $marker) -or (Get-Content $marker) -ne (Get-FileHash $exe).Hash) { throw 'No matching test installation' }
    $result = Start-Process -FilePath (Join-Path $target 'Uninstall Chefo.exe') -ArgumentList '/S','/currentuser' -WindowStyle Hidden -Wait -PassThru
    if ($result.ExitCode) { throw "Uninstaller exited $($result.ExitCode)" }
    for ($i = 0; $i -lt 60 -and (Test-Path $exe); $i++) { Start-Sleep -Seconds 1 }
    if ((Get-ChefoRegistration) -or (Test-Path $exe) -or ($links | Where-Object { Test-Path $_ })) { throw 'Uninstallation incomplete' }
    Remove-Item -LiteralPath $marker
    Write-Output 'Uninstalled and verified removal of shortcuts and registration'
}
