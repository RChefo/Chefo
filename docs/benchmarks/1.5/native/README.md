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
