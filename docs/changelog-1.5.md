# Chefo 1.5 preview

## Updating from the desktop

Chefo checks GitHub Releases after startup and then hourly by default. In Settings, search for **Updates** to turn automatic checks off, change the interval from 15 minutes to one week or select **preview**. The default **stable** channel skips prereleases. **Help → Check for Updates** also works when automatic checks are off.

The notification shows the version and signed release notes. **Later** dismisses it for this session. Check manually to see the same offer again. Only **Update Now** authorizes an installer download. Save dirty editors and close extra windows first. Chefo checks again before restarting, so editing during the download can stop the update. A canceled or interrupted download needs fresh approval to retry.

The first installation of a 1.5 preview is a one-time baseline for older versions without this updater. Subsequent eligible releases are offered inside Chefo. Keep the installation in a writable per-user location for unattended replacement after approval.

## Changes since 1.4

| Version | Changes |
| --- | --- |
| Beta 2 | Introduced approval-only Windows and macOS updates, signed notices and per-platform installers. Added dense search match indexing, deferred Local History expiration and reduced allocations for large Git status results. |
| Beta 3 | Checks the newly installed version before discarding the recovery copy. Separates history cleanup by workspace, reduces save-time disk access and clears stale update offers. |
| Beta 4 | Removes completed update control files after restart without deleting retained recovery copies. Improves notification punctuation and dismisses the save reminder automatically. |

## Distribution and recovery

GitHub Actions builds native x64 Windows, arm64 macOS and x64 macOS installers on version tags. A separate protected job signs a manifest containing the product, version, release notes, package names, sizes and SHA-256 digests. The publisher checks the uploaded files before making the release visible.

On Windows the helper retains a copy of the previous application files during setup. On macOS the helper verifies the incoming bundle and swaps it with the old one on the same volume. If macOS prevents replacement, Chefo opens the verified disk image and explains the confirmation steps. The update key does not provide Windows Authenticode or Apple Developer ID signing. SmartScreen and Gatekeeper can still block installation.

See the [verification results](verification-1.5.md) for observed upgrades and performance trade-offs, and the [release guide](releases.md) for recovery limits and key rotation.
