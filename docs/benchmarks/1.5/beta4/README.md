# Chefo 1.5.0-beta.4 measurements

These files come from the [native tag build and installation checks](https://github.com/RChefo/Chefo/actions/runs/50893292317). Each arrow follows the same workload on the same runner, from the original path to the selected implementation.

## Native adapters

Each cell is the median of five processes. First use and repeated wall times are milliseconds per operation. CPU is the parent process total in milliseconds across the repeated operations only. Windows reports coarse time increments, so zero means below the measurement resolution. Peak memory is the parent process maximum RSS in KiB. History includes the helper's launch and IPC in wall time but excludes its own CPU and memory. First use is the first operation in the harness, separate from editor startup.

| Platform | Workload | Repeats | First use | Repeated | CPU | Peak memory |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Windows | Search offsets | 4 | 4.63 → 1.71 | 3.5 → 0.09 | 15 → 0 | 46252 → 44632 |
| Windows | Git status | 25 | 2.85 → 2.64 | 1.52 → 0.93 | 32 → 31 | 97264 → 44836 |
| Windows | History expiration | 6 | 31.89 → 8.31 | 30.22 → 5.07 | 188 → 15 | 47260 → 45280 |
| Apple Silicon | Search offsets | 4 | 13.36 → 2.41 | 12.36 → 0.39 | 49.1 → 2.66 | 60624 → 59632 |
| Apple Silicon | Git status | 25 | 10.9 → 4.89 | 5.76 → 2.43 | 171.78 → 61.1 | 122560 → 59856 |
| Apple Silicon | History expiration | 6 | 18.44 → 19.12 | 11.52 → 16.14 | 67.15 → 23.7 | 61232 → 62800 |
| Intel Mac | Search offsets | 4 | 14.99 → 1.75 | 11.64 → 0.36 | 47.53 → 2.62 | 49304 → 48548 |
| Intel Mac | Git status | 25 | 8.66 → 3.74 | 4.87 → 2.57 | 136.89 → 65.08 | 103328 → 48232 |
| Intel Mac | History expiration | 6 | 22.79 → 23.97 | 14.05 → 18.97 | 94.61 → 29.74 | 50428 → 51320 |

[Workloads](../../../../tests/native-bench.cjs) use 1,024 match positions on one Unicode line, 50,000 Git status entries and 2,048 history revisions. All three paths check their outputs. The original synchronous history scan is faster on both Mac runners, but blocks the extension host. The new deferred scan trades wall time for responsiveness. The raw data includes the JavaScript alternative.

## Atomic snapshots

For 16 MiB, median buffered copy → atomic copy time was 8.68 → 5.47 ms on Windows, 25.08 → 24.90 ms on Apple Silicon and 23.32 → 25.84 ms on Intel. Peak RSS fell from 99,076 to 34,184 KiB, 130,240 to 48,880 KiB and 119,568 to 38,100 KiB respectively. Smaller copies can cost more. The 1 MiB Intel operation took 0.99 → 1.87 ms. [Snapshot tests](../../../../tests/history-bench.cjs) check file contents and include other copy strategies.

## Installed editor

[Desktop test](../../../../tests/search-desktop.cjs) medians compare the same installed application with the Rust search adapter disabled and enabled. These tiny-project timings include normal startup work. CPU and working set are the sum of Electron-reported processes before the first query. Shared memory can count more than once and separate tools may be missing.

| Platform | Pairs | Welcome ms | First result ms | CPU seconds | Working set KiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Windows | 1 | 7625 → 7301 | 108 → 102 | 12.70 → 12.59 | 1105408 → 1077584 |
| Apple Silicon | 3 | 11140 → 11400 | 113 → 142 | 15.69 → 15.56 | 1328416 → 1300816 |
| Intel Mac | 3 | 16361 → 13473 | 67 → 91 | 19.74 → 18.55 | 1207384 → 1073576 |

Both Mac first queries were slower in this small sample. The sample sizes and variable runner load preclude conclusions about startup performance. See the [larger search workload](../../../verification-1.5.md#search-investigation) for repeated queries.
