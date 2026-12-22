# Desktop service measurements

Wall time and CPU time are in milliseconds. RSS is in MiB. The percentage is the change in elapsed time relative to the previous path. A negative value means the new path finished sooner. Each link opens the raw samples. See the [method and limits](../../../rust-services.md).

## [darwin arm64](services-darwin-arm64.json)

Node v24.24.0. Each cell shows the median across fresh processes. CPU covers the driver process. The standalone worker used by the old history scanner consumes additional CPU outside this number.

| Service and control | First call | Warm call | Warm change | CPU per warm call | Peak RSS |
| --- | ---: | ---: | ---: | ---: | ---: |
| directory · theia to Rust | 118.444 → 6.868 | 93.956 → 3.901 | -95.8% | 156.128 → 5.798 | 246.047 → 101.5 |
| directory · dirent to Rust | 5.753 → 6.868 | 4.54 → 3.901 | -14.1% | 8.597 → 5.798 | 100.969 → 101.5 |
| history · worker to Rust | 14.413 → 7.632 | 14.258 → 5.989 | -58.0% | 2.694 → 5.978 | 60.781 → 57.422 |
| history · async to Rust | 22.192 → 7.632 | 17.826 → 5.989 | -66.4% | 38.143 → 5.978 | 63.469 → 57.422 |
| revisions · glob to Rust | 20.323 → 4.474 | 7.357 → 2.788 | -62.1% | 8.749 → 2.837 | 65.703 → 50.547 |
| revisions · node to Rust | 5.595 → 4.474 | 3.337 → 2.788 | -16.5% | 3.611 → 2.837 | 56.547 → 50.547 |
| original · glob to Rust | 19.741 → 1.41 | 7.543 → 0.118 | -98.4% | 9.836 → 0.127 | 64.984 → 50.266 |
| original · node to Rust | 3.638 → 1.41 | 3.68 → 0.118 | -96.8% | 3.712 → 0.127 | 50.797 → 50.266 |
| purge · portable to Rust | 63.875 → 27.173 | 54.009 → 24.218 | -55.2% | 54.77 → 22.044 | 57.641 → 55.328 |
| git · wasm to Rust | 4.414 → 1.965 | 1.88 → 0.565 | -69.9% | 1.897 → 0.58 | 53.938 → 51.109 |
| search · wasm to Rust | 20.661 → 11.056 | 17.177 → 4.861 | -71.7% | 17.597 → 5.56 | 55.281 → 53.516 |
| theme · node to Rust | 286.125 → 118.833 | 254.698 → 122.841 | -51.8% | 290.755 → 135.843 | 67.828 → 49.156 |

## [darwin x64](services-darwin-x64.json)

Node v24.24.0. Each cell shows the median across fresh processes. CPU covers the driver process. The standalone worker used by the old history scanner consumes additional CPU outside this number.

| Service and control | First call | Warm call | Warm change | CPU per warm call | Peak RSS |
| --- | ---: | ---: | ---: | ---: | ---: |
| directory · theia to Rust | 324.429 → 12.391 | 317.801 → 8.776 | -97.2% | 427.371 → 11.893 | 229.66 → 87.48 |
| directory · dirent to Rust | 13.588 → 12.391 | 9.189 → 8.776 | -4.5% | 10.912 → 11.893 | 86.762 → 87.48 |
| history · worker to Rust | 23.25 → 10.036 | 22.72 → 6.37 | -72.0% | 4.872 → 6.317 | 48.438 → 44.945 |
| history · async to Rust | 66.607 → 10.036 | 53.378 → 6.37 | -88.1% | 89.685 → 6.317 | 51.75 → 44.945 |
| revisions · glob to Rust | 37.223 → 7.186 | 13.564 → 5.164 | -61.9% | 14.143 → 5.204 | 51.813 → 38.715 |
| revisions · node to Rust | 10.173 → 7.186 | 7.543 → 5.164 | -31.5% | 7.834 → 5.204 | 44.172 → 38.715 |
| original · glob to Rust | 42.019 → 2.564 | 12.947 → 0.258 | -98.0% | 16.087 → 0.274 | 52 → 38.398 |
| original · node to Rust | 6.557 → 2.564 | 6.07 → 0.258 | -95.7% | 6.129 → 0.274 | 39.148 → 38.398 |
| purge · portable to Rust | 158.349 → 53.69 | 157.728 → 47.087 | -70.1% | 175.484 → 46.025 | 45.566 → 42.93 |
| git · wasm to Rust | 3.77 → 1.981 | 2.03 → 0.56 | -72.4% | 2.062 → 0.574 | 41.938 → 39.52 |
| search · wasm to Rust | 16.289 → 11.509 | 10.752 → 5.354 | -50.2% | 11.765 → 6.254 | 43.484 → 41.891 |
| theme · node to Rust | 343.709 → 179.584 | 350.564 → 152.383 | -56.5% | 731.682 → 273.026 | 56.559 → 37.191 |

## [win32 x64](services-win32-x64.json)

Node v24.24.0. Each cell shows the median across fresh processes. CPU covers the driver process. The standalone worker used by the old history scanner consumes additional CPU outside this number.

| Service and control | First call | Warm call | Warm change | CPU per warm call | Peak RSS |
| --- | ---: | ---: | ---: | ---: | ---: |
| directory · theia to Rust | 203.859 → 5.164 | 193.445 → 2.45 | -98.7% | 370 → 2.667 | 206.027 → 80.027 |
| directory · dirent to Rust | 3.673 → 5.164 | 2.223 → 2.45 | 10.2% | 2.667 → 2.667 | 80.008 → 80.027 |
| history · worker to Rust | 10.628 → 5.353 | 7.011 → 2.77 | -60.5% | 0 → 2.667 | 42.613 → 40.461 |
| history · async to Rust | 65.486 → 5.353 | 54.258 → 2.77 | -94.9% | 148.5 → 2.667 | 45.105 → 40.461 |
| revisions · glob to Rust | 19.279 → 4.728 | 5.306 → 2.677 | -49.5% | 5.875 → 2 | 43.211 → 37.531 |
| revisions · node to Rust | 4.78 → 4.728 | 2.342 → 2.677 | 14.3% | 2 → 2 | 39.18 → 37.531 |
| original · glob to Rust | 18.596 → 1.594 | 5.012 → 0.118 | -97.7% | 7.75 → 0 | 43.516 → 36.75 |
| original · node to Rust | 2.493 → 1.594 | 2.062 → 0.118 | -94.3% | 1.875 → 0 | 37.145 → 36.75 |
| purge · portable to Rust | 164.727 → 103.103 | 148.606 → 81.852 | -44.9% | 133 → 70 | 39.688 → 37.309 |
| git · wasm to Rust | 3.384 → 1.652 | 1.871 → 0.565 | -69.8% | 1.8 → 0.886 | 39.422 → 38.141 |
| search · wasm to Rust | 16.206 → 8.673 | 11.653 → 4.066 | -65.1% | 11.75 → 3.917 | 39.992 → 39.047 |
| theme · node to Rust | 1005.939 → 1145.669 | 979.952 → 838.517 | -14.4% | 1054.5 → 906 | 52.648 → 35.93 |

## [Installed beta 8 · darwin-arm64](desktop8-darwin-arm64.json)

Four files, 3 launch pairs of the same installer with the Rust Quick Open filter disabled and enabled. Startup metrics precede the first query. They describe normal run variation. Memory and CPU cover only Electron-reported processes. Medians unless specified.

| Metric | Filter off | Default | Change |
| --- | ---: | ---: | ---: |
| Welcome | 6165 | 5856 | -5.0% |
| Working set | 1293.875 | 1295.484 | 0.1% |
| Startup CPU | 8240.635 | 8540.277 | 3.6% |
| First search | 43 | 46 | 7.0% |
| Slowest first search | 191 | 63 | -67.0% |

## [Installed beta 8 · darwin-x64](desktop8-darwin-x64.json)

Four files, 3 launch pairs of the same installer with the Rust Quick Open filter disabled and enabled. Startup metrics precede the first query. They describe normal run variation. Memory and CPU cover only Electron-reported processes. Medians unless specified.

| Metric | Filter off | Default | Change |
| --- | ---: | ---: | ---: |
| Welcome | 12993 | 14371 | 10.6% |
| Working set | 1185.109 | 1181.199 | -0.3% |
| Startup CPU | 16372.516 | 17496.799 | 6.9% |
| First search | 61 | 61 | 0.0% |
| Slowest first search | 414 | 79 | -80.9% |

## [Installed beta 8 · win32-x64](desktop8-win32-x64.json)

Four files, 1 launch pairs of the same installer with the Rust Quick Open filter disabled and enabled. Startup metrics precede the first query. They describe normal run variation. Memory and CPU cover only Electron-reported processes. Medians unless specified.

| Metric | Filter off | Default | Change |
| --- | ---: | ---: | ---: |
| Welcome | 7712 | 7423 | -3.7% |
| Working set | 1077.168 | 1088.695 | 1.1% |
| Startup CPU | 12681.777 | 12231.393 | -3.6% |
| First search | 105 | 98 | -6.7% |
| Slowest first search | 105 | 98 | -6.7% |

## [Installed to extracted payload · win32 x64](extracted-win32-x64.json)

1.5.0-beta.4 to 1.5.0-beta.8. Three launches per mode. Each launch used eight provider reads and 50 searches. Tail values pool all the searches in the mode. Other figures are medians. The last column compares the candidate default with the previous release.

| Metric | Previous | Fallback | Default | Inline watcher | Change |
| --- | ---: | ---: | ---: | ---: | ---: |
| Welcome | 3904 | 3905 | 3960 | 3899 | 1.4% |
| Trust and theme ready | 4929 | 5323 | 5348 | 5614 | 8.5% |
| First directory read | 117.7 | 95.4 | 5.6 | 5.4 | -95.2% |
| Subsequent directory reads | 95 | 89.9 | 3.9 | 3.8 | -95.9% |
| First visible match | 52.5 | 49.9 | 49.1 | 54.1 | -6.5% |
| Visible match median | 43.4 | 43.4 | 43.5 | 43.4 | 0.2% |
| Backend RPC median | 40.6 | 40.7 | 40.8 | 40.7 | 0.5% |
| Visible match p95 | 49.3 | 48.7 | 49.5 | 49.9 | 0.4% |
| Backend RPC p95 | 44.7 | 43.9 | 45.8 | 46.2 | 2.5% |
| Visible match max | 53.7 | 53.5 | 58.3 | 59.2 | 8.6% |
| Backend RPC max | 47.8 | 51 | 54.9 | 51.8 | 14.9% |
| Create, rename and delete | 533 | 536 | 400 | 567 | -25.0% |
| idle processes | 11 | 11 | 11 | 10 | 0.0% |
| idle RSS | 2112.75 | 1882.469 | 2111.305 | 1996.75 | -0.1% |
| idle cumulative CPU | 16062.5 | 15562.5 | 15437.5 | 16000 | -3.9% |
| active processes | 11 | 11 | 11 | 10 | 0.0% |
| active RSS | 1858.746 | 1847.629 | 1853.594 | 1771.57 | -0.3% |
| active cumulative CPU | 21093.75 | 20453.125 | 18500 | 18937.5 | -12.3% |

Local PC. The baseline was the installed copy. The candidate was extracted from an authenticated installer and used a separate profile with the window hidden. Both builds used the same driver and background flags. No installer ran in this comparison.

## [Installed darwin arm64](paired-darwin-arm64.json)

1.5.0-beta.4 to 1.5.0-beta.7. Three launches per mode. Each launch used eight provider reads and 50 searches. Tail values pool all the searches in the mode. Other figures are medians. The last column compares the candidate default with the previous release.

| Metric | Previous | Fallback | Default | Inline watcher | Change |
| --- | ---: | ---: | ---: | ---: | ---: |
| Welcome | 7987 | 8912 | 6935 | 7100 | -13.2% |
| Trust and theme ready | 10149 | 10557 | 8457 | 9959 | -16.7% |
| First directory read | 149.9 | 95.6 | 10.1 | 14.9 | -93.3% |
| Subsequent directory reads | 83.2 | 69.9 | 6.8 | 9.2 | -91.8% |
| First visible match | 99.4 | 69.4 | 44.8 | 55 | -54.9% |
| Visible match median | 31.9 | 28.6 | 29.5 | 33.9 | -7.5% |
| Backend RPC median | 28.2 | 25.4 | 27 | 30.1 | -4.3% |
| Visible match p95 | 59 | 39.9 | 42.6 | 59.8 | -27.8% |
| Backend RPC p95 | 49.7 | 36 | 36.1 | 51.8 | -27.4% |
| Visible match max | 102.4 | 82.5 | 50.1 | 193.2 | -51.1% |
| Backend RPC max | 79.7 | 69.2 | 44 | 169.5 | -44.8% |
| Create, rename and delete | 684 | 756 | 1035 | 675 | 51.3% |
| idle processes | 10 | 10 | 10 | 9 | 0.0% |
| idle RSS | 2052.328 | 1892.703 | 2055.594 | 1932.313 | 0.2% |
| idle cumulative CPU | 22740 | 21620 | 18200 | 19690 | -20.0% |
| active processes | 10 | 10 | 10 | 9 | 0.0% |
| active RSS | 2041.906 | 1923.813 | 2084.688 | 1832.828 | 2.1% |
| active cumulative CPU | 28120 | 25280 | 20640 | 24730 | -26.6% |

[Installed comparison](https://github.com/RChefo/Chefo/actions/runs/51117755834). The following adapter checks ran in the installed candidate extension host. Times are medians over nine calls, including the first. The default ran before the fallback.

| Operation | Fallback | Default | Change |
| --- | ---: | ---: | ---: |
| Count 50,000 Git records | 0.687 | 0.693 | 0.9% |
| Scan 1,024 snapshots | 7.242 | 2.889 | -60.1% |

Removing the 1,024 expired files took 120.997 ms in one run. A directory and unrelated file survived.

### Mixed editor session · darwin arm64

One timed session per release in a small workspace. The driver opened files, visited settings, saved text, and waited up to five seconds between iterations. Open latency ends when the requested editor is visible. It excludes the deliberate wait. CPU is cumulative for surviving processes.

| Metric | Previous | Default | Change |
| --- | ---: | ---: | ---: |
| Opens | 26 | 26 |  |
| Saves | 3 | 3 |  |
| Open median | 494 | 397 | -19.6% |
| Open p95 | 1066 | 735 | -31.1% |
| Final RSS | 2260.938 | 2179.688 | -3.6% |
| Highest sampled RSS | 2409.484 | 2186.641 | -9.2% |
| Final cumulative CPU | 80350 | 85230 | 6.1% |

## [Installed darwin x64](paired-darwin-x64.json)

1.5.0-beta.4 to 1.5.0-beta.7. Three launches per mode. Each launch used eight provider reads and 50 searches. Tail values pool all the searches in the mode. Other figures are medians. The last column compares the candidate default with the previous release.

| Metric | Previous | Fallback | Default | Inline watcher | Change |
| --- | ---: | ---: | ---: | ---: | ---: |
| Welcome | 16237 | 12505 | 11733 | 11386 | -27.7% |
| Trust and theme ready | 21201 | 17811 | 15637 | 14607 | -26.2% |
| First directory read | 285.5 | 342.3 | 24.8 | 55.1 | -91.3% |
| Subsequent directory reads | 223.8 | 176.6 | 23.2 | 52.1 | -89.6% |
| First visible match | 63.4 | 74.2 | 77.6 | 60.4 | 22.4% |
| Visible match median | 47.5 | 44.5 | 45.5 | 44.3 | -4.2% |
| Backend RPC median | 41.2 | 39.7 | 39.8 | 39 | -3.4% |
| Visible match p95 | 78.3 | 60.6 | 119.1 | 66.2 | 52.1% |
| Backend RPC p95 | 54.2 | 52.9 | 93.6 | 59 | 72.7% |
| Visible match max | 153.1 | 142.5 | 512.8 | 165.6 | 234.9% |
| Backend RPC max | 123.8 | 104.9 | 502 | 160.8 | 305.5% |
| Create, rename and delete | 1288 | 932 | 642 | 883 | -50.2% |
| idle processes | 10 | 10 | 7 | 9 | -30.0% |
| idle RSS | 1683.254 | 1913.188 | 1600.035 | 1715.301 | -4.9% |
| idle cumulative CPU | 40290 | 38920 | 36470 | 35260 | -9.5% |
| active processes | 10 | 10 | 10 | 9 | 0.0% |
| active RSS | 1744.023 | 1738.941 | 1720.074 | 1667.059 | -1.4% |
| active cumulative CPU | 53600 | 54870 | 49960 | 47730 | -6.8% |

[Installed comparison](https://github.com/RChefo/Chefo/actions/runs/51106017386). The following adapter checks ran in the installed candidate extension host. Times are medians over nine calls, including the first. The default ran before the fallback.

| Operation | Fallback | Default | Change |
| --- | ---: | ---: | ---: |
| Count 50,000 Git records | 2.061 | 3.428 | 66.4% |
| Scan 1,024 snapshots | 21.811 | 11.691 | -46.4% |

Removing the 1,024 expired files took 198.86 ms in one run. A directory and unrelated file survived.

### Mixed editor session · darwin x64

One timed session per release in a small workspace. The driver opened files, visited settings, saved text, and waited up to five seconds between iterations. Open latency ends when the requested editor is visible. It excludes the deliberate wait. CPU is cumulative for surviving processes.

| Metric | Previous | Default | Change |
| --- | ---: | ---: | ---: |
| Opens | 24 | 26 |  |
| Saves | 3 | 3 |  |
| Open median | 514 | 384 | -25.3% |
| Open p95 | 1114 | 792 | -28.9% |
| Final RSS | 2646.289 | 2597.16 | -1.9% |
| Highest sampled RSS | 2646.289 | 2606.359 | -1.5% |
| Final cumulative CPU | 142380 | 137060 | -3.7% |

## [Installed win32 x64](paired-win32-x64.json)

1.5.0-beta.4 to 1.5.0-beta.7. Three launches per mode. Each launch used eight provider reads and 50 searches. Tail values pool all the searches in the mode. Other figures are medians. The last column compares the candidate default with the previous release.

| Metric | Previous | Fallback | Default | Inline watcher | Change |
| --- | ---: | ---: | ---: | ---: | ---: |
| Welcome | 5883 | 5741 | 5697 | 5637 | -3.2% |
| Trust and theme ready | 7690 | 7442 | 7471 | 7356 | -2.8% |
| First directory read | 132 | 127 | 7.6 | 7.3 | -94.2% |
| Subsequent directory reads | 111 | 114.8 | 5.4 | 5.4 | -95.1% |
| First visible match | 74.8 | 70.3 | 68.5 | 67.1 | -8.4% |
| Visible match median | 57.9 | 57.7 | 57.3 | 57.5 | -1.0% |
| Backend RPC median | 54.5 | 54.1 | 53.9 | 53.8 | -1.1% |
| Visible match p95 | 64.3 | 62 | 62.1 | 62 | -3.4% |
| Backend RPC p95 | 59.2 | 58.2 | 57.7 | 57.3 | -2.5% |
| Visible match max | 169.7 | 103.9 | 69.5 | 96.5 | -59.0% |
| Backend RPC max | 165.1 | 91.8 | 59.4 | 93.2 | -64.0% |
| Create, rename and delete | 515 | 514 | 462 | 494 | -10.3% |
| idle processes | 11 | 11 | 11 | 10 | 0.0% |
| idle RSS | 1754.414 | 1765.223 | 2086.379 | 1794.668 | 18.9% |
| idle cumulative CPU | 21250 | 21078.125 | 20406.25 | 20390.625 | -4.0% |
| active processes | 11 | 11 | 11 | 10 | 0.0% |
| active RSS | 1764.617 | 1770.977 | 1938.52 | 1810.813 | 9.9% |
| active cumulative CPU | 27062.5 | 26500 | 24046.875 | 23890.625 | -11.1% |

[Installed comparison](https://github.com/RChefo/Chefo/actions/runs/51097807211). The following adapter checks ran in the installed candidate extension host. Times are medians over nine calls, including the first. The default ran before the fallback.

| Operation | Fallback | Default | Change |
| --- | ---: | ---: | ---: |
| Count 50,000 Git records | 1.296 | 0.794 | -38.7% |
| Scan 1,024 snapshots | 15.743 | 5.563 | -64.7% |

Removing the 1,024 expired files took 109.177 ms in one run. A directory and unrelated file survived.

### Mixed editor session · win32 x64

One timed session per release in a small workspace. The driver opened files, visited settings, saved text, and waited up to five seconds between iterations. Open latency ends when the requested editor is visible. It excludes the deliberate wait. CPU is cumulative for surviving processes.

| Metric | Previous | Default | Change |
| --- | ---: | ---: | ---: |
| Opens | 29 | 29 |  |
| Saves | 3 | 3 |  |
| Open median | 202 | 219 | 8.4% |
| Open p95 | 364 | 329 | -9.6% |
| Final RSS | 2113.109 | 2230.051 | 5.5% |
| Highest sampled RSS | 2802.988 | 2871.223 | 2.4% |
| Final cumulative CPU | 79656.25 | 75218.75 | -5.6% |

## [File enumeration experiment · darwin x64 · hosted · 10106 files · 1 worker](traversal-darwin-x64.json)

ripgrep 15.0.0 (rev 3a612f88b8), Node v24.24.0. 30 samples per row, rotating order. All seven file sets matched. The first difference in ordering occurred at index 0 in the large tree (−1 means identical). The process columns measure synchronous spawn and time to first output. The in-process prototype delivers one bounded batch. Neither path includes UI or fuzzy ranking.

| Path | Workload | Spawn | First output | Total median | Total p95 | Total maximum |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| installed | version | 3.107 | 8.213 | 8.71 | 16.205 | 16.433 |
| installed | small | 2.924 | 12.462 | 13.337 | 26.73 | 33.167 |
| installed | large | 3.008 | 15.054 | 30.114 | 72.389 | 108.715 |
| prototype | small | — | — | 0.725 | 1.108 | 1.671 |
| prototype | large | — | — | 33.767 | 46.167 | 55.464 |

## [File enumeration experiment · win32 x64 · local · 100106 files · 4 workers](traversal-local-parallel-wide-win32-x64.json)

ripgrep 15.0.0 (rev 3a612f88b8), Node v24.19.0. 32 samples per row, rotating order. All seven file sets matched. The first difference in ordering occurred at index 5 in the large tree (−1 means identical). The process columns measure synchronous spawn and time to first output. The in-process prototype delivers one bounded batch. Neither path includes UI or fuzzy ranking.

| Path | Workload | Spawn | First output | Total median | Total p95 | Total maximum |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| installed | version | 22.887 | 64.022 | 87.356 | 178.396 | 252.741 |
| installed | small | 41.006 | 84.587 | 110.664 | 240.518 | 280.552 |
| installed | large | 40.773 | 81.667 | 182.019 | 353.889 | 390.949 |
| extracted | version | 41.135 | 80.639 | 105.478 | 237.388 | 268.169 |
| extracted | small | 41.255 | 88.076 | 111.281 | 213.68 | 302.7 |
| extracted | large | 23.975 | 69.129 | 169.217 | 261.595 | 294.274 |
| prototype | small | — | — | 3.877 | 7.319 | 8.488 |
| prototype | large | — | — | 178.393 | 189.486 | 199.888 |

## [File enumeration experiment · win32 x64 · local · 10106 files · 4 workers](traversal-local-parallel-win32-x64.json)

ripgrep 15.0.0 (rev 3a612f88b8), Node v24.19.0. 32 samples per row, rotating order. All seven file sets matched. The first difference in ordering occurred at index 5 in the large tree (−1 means identical). The process columns measure synchronous spawn and time to first output. The in-process prototype delivers one bounded batch. Neither path includes UI or fuzzy ranking.

| Path | Workload | Spawn | First output | Total median | Total p95 | Total maximum |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| installed | version | 24.293 | 59.34 | 80.87 | 170.019 | 183.48 |
| installed | small | 38.039 | 79.881 | 102.507 | 195.873 | 235.172 |
| installed | large | 37.881 | 77.607 | 115.049 | 182.857 | 207.456 |
| extracted | version | 37.728 | 71.843 | 92.853 | 142.576 | 160.532 |
| extracted | small | 38.952 | 80.57 | 101.904 | 214.04 | 497.962 |
| extracted | large | 37.945 | 76.62 | 115.944 | 211.535 | 229.583 |
| prototype | small | — | — | 3.771 | 5.172 | 5.562 |
| prototype | large | — | — | 27.434 | 33.896 | 35.988 |

## [File enumeration experiment · win32 x64 · local · 100106 files · 1 worker](traversal-local-wide-win32-x64.json)

ripgrep 15.0.0 (rev 3a612f88b8), Node v24.19.0. 32 samples per row, rotating order. All seven file sets matched. The first difference in ordering occurred at index 0 in the large tree (−1 means identical). The process columns measure synchronous spawn and time to first output. The in-process prototype delivers one bounded batch. Neither path includes UI or fuzzy ranking.

| Path | Workload | Spawn | First output | Total median | Total p95 | Total maximum |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| installed | version | 21.98 | 56.012 | 77.034 | 172.834 | 181.779 |
| installed | small | 37.745 | 78.381 | 99.365 | 193.057 | 209.845 |
| installed | large | 37.206 | 74.837 | 165.888 | 262.801 | 306.469 |
| extracted | version | 38.001 | 72.451 | 93.585 | 163.16 | 164.387 |
| extracted | small | 37.103 | 78.62 | 99.831 | 211.847 | 212.535 |
| extracted | large | 22.639 | 61.011 | 153.419 | 295.375 | 308.027 |
| prototype | small | — | — | 1.117 | 8.549 | 9.046 |
| prototype | large | — | — | 490.196 | 581.567 | 584.23 |

## [File enumeration experiment · win32 x64 · local · 10106 files · 1 worker](traversal-local-win32-x64.json)

ripgrep 15.0.0 (rev 3a612f88b8), Node v24.19.0. 32 samples per row, rotating order. All seven file sets matched. The first difference in ordering occurred at index 0 in the large tree (−1 means identical). The process columns measure synchronous spawn and time to first output. The in-process prototype delivers one bounded batch. Neither path includes UI or fuzzy ranking.

| Path | Workload | Spawn | First output | Total median | Total p95 | Total maximum |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| installed | version | 21.754 | 56.371 | 77.916 | 156.464 | 220.205 |
| installed | small | 36.748 | 78.945 | 99.653 | 191.764 | 205.258 |
| installed | large | 37.951 | 78.813 | 117.331 | 197.652 | 221.782 |
| extracted | version | 37.478 | 72.454 | 93.791 | 183.63 | 199.159 |
| extracted | small | 37.413 | 77.613 | 98.703 | 191.292 | 201.944 |
| extracted | large | 36.207 | 74.696 | 113.749 | 223.672 | 309.831 |
| prototype | small | — | — | 1.05 | 1.499 | 1.627 |
| prototype | large | — | — | 44.298 | 61.12 | 62.357 |

## [File enumeration experiment · win32 x64 · hosted · 10106 files · 1 worker](traversal-win32-x64.json)

ripgrep 15.0.0 (rev 3a612f88b8), Node v24.24.0. 30 samples per row, rotating order. All seven file sets matched. The first difference in ordering occurred at index 0 in the large tree (−1 means identical). The process columns measure synchronous spawn and time to first output. The in-process prototype delivers one bounded batch. Neither path includes UI or fuzzy ranking.

| Path | Workload | Spawn | First output | Total median | Total p95 | Total maximum |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| installed | version | 1.75 | 16.441 | 17.849 | 19.624 | 20.048 |
| installed | small | 1.629 | 18.74 | 20.336 | 21.877 | 23.485 |
| installed | large | 1.509 | 19.065 | 38.011 | 40.134 | 42.929 |
| prototype | small | — | — | 0.848 | 1.055 | 1.323 |
| prototype | large | — | — | 28.804 | 31.025 | 33.747 |

## [Explorer repeat · win32 x64 · extracted, background](watch-extracted-win32-x64.json)

1.5.0-beta.8. Eight pairs in alternating order. Only the directory reader changes. The first cycle retains the original driver backoff. The next ten cycles per launch check both names at 16 ms intervals plus driver overhead, giving 80 cycles per variant. Times in ms unless specified.

| Metric | Previous reader | Rust reader | Change |
| --- | ---: | ---: | ---: |
| First cycle median | 359 | 371 | 3.3% |
| create median | 110.1 | 107.08 | -2.7% |
| create p95 | 131.12 | 122.16 | -6.8% |
| rename median | 126.26 | 126.77 | 0.4% |
| rename p95 | 138.78 | 137.61 | -0.8% |
| remove median | 124.01 | 126.22 | 1.8% |
| remove p95 | 136.14 | 141.36 | 3.8% |
| cycle median | 362.99 | 359.09 | -1.1% |
| cycle p95 | 389.54 | 396.61 | 1.8% |
| Subsequent directory reads | 54.7 | 3.7 | -93.2% |
| Active RSS (MiB) | 1873.465 | 1862.258 | -0.6% |
| Active CPU | 24218.75 | 22468.75 | -7.2% |

## [Search repeat · darwin x64](latency-darwin-x64.json)

1.5.0-beta.7. Eight pairs in alternating order. All other native paths enabled. Latency distributions pool 400 queries per mode. The last two rows are counts.

| Metric | WebAssembly | Native | Change |
| --- | ---: | ---: | ---: |
| Visible median | 42.5 | 42.8 | 0.7% |
| Backend RPC median | 37.2 | 37.6 | 1.1% |
| Visible p95 | 92.4 | 84.7 | -8.3% |
| Backend RPC p95 | 88 | 71.1 | -19.2% |
| Visible p99 | 192.4 | 191.2 | -0.6% |
| Backend RPC p99 | 146 | 177.9 | 21.8% |
| Visible max | 474.1 | 505.2 | 6.6% |
| Backend RPC max | 462.4 | 358.2 | -22.5% |
| Active RSS | 1728.199 | 1735.871 | 0.4% |
| Active CPU | 42000 | 40460 | -3.7% |
| Launches with more active than idle processes | 0 | 1 | n/a |
| Queries above 100 ms | 20 | 18 | -10.0% |

## [Memory repeat · win32 x64](memory-win32-x64.json)

1.5.0-beta.7. The four paths each ran eight times, twice per position. The first block rotates the order and the second rotates in reverse order. Each launch uses a new profile. CPU is cumulative, in ms. Settled means approximately 30 seconds after trust and theme readiness. Private memory uses the Windows process private page count converted from bytes. Medians unless specified.

| Metric | Fallback | Native directory and search | Native theme | Default | Default vs fallback |
| --- | ---: | ---: | ---: | ---: | ---: |
| Welcome | 6031 | 5995 | 5989 | 6019 | -0.2% |
| Trust and theme ready | 7783 | 7737 | 7712 | 7780 | -0.0% |
| Subsequent directory reads | 199.6 | 5.9 | 198.6 | 5.8 | -97.1% |
| Visible match median | 60.1 | 60.3 | 60 | 60.6 | 0.8% |
| Visible match p95 | 65.8 | 64.9 | 64.9 | 66.3 | 0.8% |
| idle RSS | 1778.465 | 1766.637 | 1767.605 | 1755.387 | -1.3% |
| idle RSS p95 | 1988.031 | 1964.875 | 1840.676 | 1791.305 | -9.9% |
| idle private memory | 1393.223 | 1368.355 | 1377.027 | 1367.805 | -1.8% |
| idle CPU | 22234.375 | 21765.625 | 21687.5 | 21875 | -1.6% |
| active RSS | 1771.012 | 1754.426 | 1779.418 | 1775.223 | 0.2% |
| active RSS p95 | 1796.625 | 1789.609 | 1869.281 | 1781.688 | -0.8% |
| active private memory | 1367.926 | 1358.828 | 1379.926 | 1359.883 | -0.6% |
| active CPU | 28671.875 | 25140.625 | 28046.875 | 25109.375 | -12.4% |
| settled RSS | 1518.254 | 1521.383 | 1524.313 | 1520.285 | 0.1% |
| settled RSS p95 | 1546.363 | 1578.852 | 1582.566 | 1560.484 | 0.9% |
| settled private memory | 1138.398 | 1137.164 | 1133.789 | 1127.094 | -1.0% |
| settled CPU | 29828.125 | 26250 | 29312.5 | 26343.75 | -11.7% |

## [Extension discovery experiment · darwin-arm64](manifests-darwin-arm64.json)

120 bundled manifests. Seven fresh processes per method, identical parsed content. The first call includes module loading. The next seven calls are averaged per process. CPU includes all eight calls. Numbers below are medians. The experiment runs separately from the application.

| Method | First call | Repeated call | Mean CPU per call | Peak RSS |
| --- | ---: | ---: | ---: | ---: |
| Theia layout probes | 30.646 | 19.227 | 32.986 | 107.922 |
| Node access probes | 27.11 | 18.115 | 29.724 | 107.984 |
| Node known layout | 20.184 | 13.899 | 21.216 | 110.906 |
| Rust single task | 19.203 | 12.151 | 14.519 | 96.953 |
| Rust four tasks | 15.315 | 10.185 | 15.193 | 97.109 |

## [Extension discovery experiment · darwin-x64](manifests-darwin-x64.json)

120 bundled manifests. Seven fresh processes per method, identical parsed content. The first call includes module loading. The next seven calls are averaged per process. CPU includes all eight calls. Numbers below are medians. The experiment runs separately from the application.

| Method | First call | Repeated call | Mean CPU per call | Peak RSS |
| --- | ---: | ---: | ---: | ---: |
| Theia layout probes | 82.442 | 67.514 | 113.754 | 96.219 |
| Node access probes | 80.109 | 55.032 | 96.939 | 97.191 |
| Node known layout | 65.282 | 43.688 | 81.055 | 90.414 |
| Rust single task | 42.113 | 29.204 | 35.773 | 85.09 |
| Rust four tasks | 48.205 | 26.659 | 38.914 | 84.832 |

## [Extension discovery experiment · win32-x64](manifests-win32-x64.json)

120 bundled manifests. Seven fresh processes per method, identical parsed content. The first call includes module loading. The next seven calls are averaged per process. CPU includes all eight calls. Numbers below are medians. The experiment runs separately from the application.

| Method | First call | Repeated call | Mean CPU per call | Peak RSS |
| --- | ---: | ---: | ---: | ---: |
| Theia layout probes | 44.194 | 30.26 | 60.5 | 89.355 |
| Node access probes | 44.438 | 29.97 | 64.5 | 94.641 |
| Node known layout | 31.609 | 19.711 | 37.25 | 86.883 |
| Rust single task | 29.636 | 21.405 | 27.375 | 71.953 |
| Rust four tasks | 23.918 | 16.571 | 35 | 69.625 |

## [ESLint configuration lookup experiment · darwin x64](lint-darwin-x64.json)

Node v24.24.0. Five fresh processes per path. The first check includes native module loading when applicable. Repeated time averages the following 30 checks. CPU averages all 31 calls. The table reports medians across processes. All cases delegate linting to the project. Neither experiment ships.

| Project and path | First call | Repeated call | Mean CPU per call | Peak RSS |
| --- | ---: | ---: | ---: | ---: |
| small · Node | 1.872 | 0.849 | 1.084 | 37.965 |
| small · Rust prefilter | 3.139 | 0.532 | 0.768 | 38.102 |
| small · Rust matcher | 2.296 | 0.333 | 0.496 | 37.219 |
| wide · Node | 12.455 | 8.96 | 9.431 | 43.813 |
| wide · Rust prefilter | 9.248 | 6.37 | 6.637 | 38.094 |
| wide · Rust matcher | 8.407 | 6.211 | 6.38 | 37.148 |
| package · Node | 13.563 | 9.627 | 10.151 | 44.156 |
| package · Rust prefilter | 10.977 | 7.303 | 7.592 | 38.52 |
| package · Rust matcher | 9.923 | 7.167 | 7.436 | 38.656 |
| direct · Node | 8.699 | 8.14 | 8.389 | 39.07 |
| direct · Rust prefilter | 13.386 | 10.095 | 10.457 | 39.207 |
| direct · Rust matcher | 4.102 | 1.929 | 2.129 | 37.195 |

## [ESLint configuration lookup experiment · win32 x64](lint-win32-x64.json)

Node v24.24.0. Five fresh processes per path. The first check includes native module loading when applicable. Repeated time averages the following 30 checks. CPU averages all 31 calls. The table reports medians across processes. All cases delegate linting to the project. Neither experiment ships.

| Project and path | First call | Repeated call | Mean CPU per call | Peak RSS |
| --- | ---: | ---: | ---: | ---: |
| small · Node | 0.983 | 0.225 | 0.484 | 33.516 |
| small · Rust prefilter | 1.983 | 0.194 | 0.484 | 34.137 |
| small · Rust matcher | 1.622 | 0.123 | 0 | 33.184 |
| wide · Node | 3.078 | 1.293 | 1 | 39.281 |
| wide · Rust prefilter | 3.303 | 1.373 | 1.516 | 36.32 |
| wide · Rust matcher | 2.958 | 1.264 | 0.968 | 35.563 |
| package · Node | 3.6 | 1.47 | 1.484 | 39.059 |
| package · Rust prefilter | 3.869 | 1.52 | 1.516 | 37.219 |
| package · Rust matcher | 3.797 | 1.504 | 1.516 | 37.195 |
| direct · Node | 1.906 | 1.018 | 1 | 37.152 |
| direct · Rust prefilter | 3.269 | 1.265 | 1.484 | 37.891 |
| direct · Rust matcher | 1.715 | 0.204 | 0 | 35.543 |
