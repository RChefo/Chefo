# Rust component shortlist

Registry snapshot on 2026-12-21 for the [architecture audit](rust-architecture.md). Each version links to the corresponding crate entry. The repository links provide upstream source and maintenance history. License expressions come from each crate's published metadata. Native libraries, features, source bundles and transitive dependencies require their own review before distribution. These are researched alternatives. The initial Wasm filter uses the standard library. The [native service](rust-services.md) now uses [napi 3.17.0](https://crates.io/crates/napi/3.17.0), [napi-derive 3.8.0](https://crates.io/crates/napi-derive/3.8.0), [napi-build 2.7.0](https://crates.io/crates/napi-build/2.7.0) and [memchr 2.7.6](https://crates.io/crates/memchr/2.7.6). See the [lockfile](../rust/services/Cargo.lock) for transitive dependencies.

| Crate and registry version | Published | Declared license | Potential use and source |
| --- | --- | --- | --- |
| [notify 9.0.1](https://crates.io/crates/notify/9.0.1) | 2026-12-19 | CC0-1.0 | [Watcher and OS backends](https://github.com/notify-rs/notify) |
| [notify-debouncer-full 0.8.0](https://crates.io/crates/notify-debouncer-full/0.8.0) | 2026-11-21 | MIT OR Apache-2.0 | [Event coalescing and rename handling](https://github.com/notify-rs/notify) |
| [walkdir 3.1.1](https://crates.io/crates/walkdir/3.1.1) | 2026-12-12 | Unlicense OR MIT | [Sequential directory traversal](https://github.com/BurntSushi/walkdir) |
| [jwalk 0.9.0](https://crates.io/crates/jwalk/0.9.0) | 2026-08-05 | MIT | [Parallel directory traversal](https://github.com/Byron/jwalk) |
| [ignore 0.4.35](https://crates.io/crates/ignore/0.4.35) | 2026-11-22 | Unlicense OR MIT | [Ignore-aware walking used by ripgrep](https://github.com/BurntSushi/ripgrep/tree/master/crates/ignore) |
| [nucleo-matcher 0.3.1](https://crates.io/crates/nucleo-matcher/0.3.1) | 2024-02-20 | MPL-2.0 | [Alternative matcher with separate scoring semantics](https://github.com/helix-editor/nucleo) |
| [tantivy 0.27.0](https://crates.io/crates/tantivy/0.27.0) | 2026-10-17 | MIT | [Full-text indexing](https://github.com/quickwit-oss/tantivy) |
| [gix 0.91.0](https://crates.io/crates/gix/0.91.0) | 2026-11-22 | MIT OR Apache-2.0 | [Native Rust Git operations](https://github.com/GitoxideLabs/gitoxide) |
| [git2 0.22.0](https://crates.io/crates/git2/0.22.0) | 2026-12-20 | MIT OR Apache-2.0 | [libgit2 binding, review native terms separately](https://github.com/rust-lang/git2-rs) |
| [tokio 1.55.0](https://crates.io/crates/tokio/1.55.0) | 2026-12-20 | MIT | [Async helper runtime](https://github.com/tokio-rs/tokio) |
| [rayon 1.12.0](https://crates.io/crates/rayon/1.12.0) | 2026-04-14 | MIT OR Apache-2.0 | [CPU task parallelism](https://github.com/rayon-rs/rayon) |
| [portable-pty 0.9.0](https://crates.io/crates/portable-pty/0.9.0) | 2025-02-11 | MIT | [Terminal transport](https://github.com/wezterm/wezterm) |
| [napi 3.17.0](https://crates.io/crates/napi/3.17.0) | 2026-12-07 | MIT | [Node-API bridge](https://github.com/napi-rs/napi-rs) |
| [discord-rich-presence 1.2.0](https://crates.io/crates/discord-rich-presence/1.2.0) | 2026-12-21 | MIT | [Discord desktop transport](https://github.com/vionya/discord-rich-presence) |
| [self_update 1.4.0](https://crates.io/crates/self_update/1.4.0) | 2026-12-12 | MIT | [Standalone binary updater](https://github.com/jaemk/self_update) |
| [moka 0.12.16](https://crates.io/crates/moka/0.12.16) | 2026-08-09 | (MIT OR Apache-2.0) AND Apache-2.0 | [Bounded in-memory cache](https://github.com/moka-rs/moka) |
| [redb 5.0.1](https://crates.io/crates/redb/5.0.1) | 2026-12-02 | MIT OR Apache-2.0 | [Embedded persistent key-value store](https://github.com/cberner/redb) |
| [serde_json 1.0.157](https://crates.io/crates/serde_json/1.0.157) | 2026-12-07 | MIT OR Apache-2.0 | [Structured response parsing](https://github.com/serde-rs/json) |
| [memchr 2.8.4](https://crates.io/crates/memchr/2.8.4) | 2026-12-06 | Unlicense OR MIT | [Byte and substring scanning](https://github.com/BurntSushi/memchr) |
| [oxc_parser 0.163.0](https://crates.io/crates/oxc_parser/0.163.0) | 2026-12-14 | MIT | [JS/TS syntax analysis](https://github.com/oxc-project/oxc) |
| [rmp-serde 1.3.1](https://crates.io/crates/rmp-serde/1.3.1) | 2025-12-23 | MIT | [MessagePack serialization](https://github.com/3Hren/msgpack-rust) |
| [similar 3.3.0](https://crates.io/crates/similar/3.3.0) | 2026-12-12 | Apache-2.0 | [Text diff for history views](https://github.com/mitsuhiko/similar) |
| [zstd 0.14.5](https://crates.io/crates/zstd/0.14.5) | 2026-11-24 | BSD-3-Clause | [Compression, review native zstd terms separately](https://github.com/gyscos/zstd-rs) |
