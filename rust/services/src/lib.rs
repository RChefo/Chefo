// SPDX-License-Identifier: MIT
//! Async operations use the existing libuv pool. No resident runtime or IPC server.
use napi::{bindgen_prelude::AsyncTask, Env, Error, Result, Task};
use napi_derive::napi;
use std::{
    fs, io,
    path::{Path, PathBuf},
    time::UNIX_EPOCH,
};

// Opt-in diagnostics for installed-build tests. Emit only the service name
// once per process. Never log queries, filenames, or other workspace data.
macro_rules! trace {
    ($name:literal) => {{
        static ONCE: std::sync::Once = std::sync::Once::new();
        ONCE.call_once(|| {
            if std::env::var("CHEFO_TRACE_SERVICES").as_deref() == Ok("1") {
                use std::io::Write;
                let _ = writeln!(std::io::stderr(), "chefo-native:{}", $name);
            }
        });
    }};
}

fn io_error(err: io::Error) -> Error {
    Error::from_reason(err.kind().to_string())
}

// A compact UTF-8 batch avoids allocating a JS object or scheduling a stat
// callback per child. 's' entries go through Theia's own symbolic-link logic.
fn list(path: &Path) -> io::Result<String> {
    let mut rows = Vec::new();
    for child in fs::read_dir(path)? {
        let child = child?;
        let ty = child.file_type()?;
        let name = child
            .file_name()
            .into_string()
            .map_err(|_| io::ErrorKind::InvalidData)?;
        #[cfg(windows)]
        let special = {
            use std::os::windows::fs::MetadataExt;
            child.metadata()?.file_attributes() & 0x400 != 0
        };
        #[cfg(not(windows))]
        let special = ty.is_symlink();
        let kind = if special {
            's'
        } else if ty.is_file() {
            '1'
        } else if ty.is_dir() {
            '2'
        } else {
            '0'
        };
        rows.push((name, kind));
    }
    rows.sort_unstable();
    let mut result = String::with_capacity(rows.iter().map(|(name, _)| name.len() + 2).sum());
    for (name, kind) in rows {
        result.push(kind);
        result.push_str(&name);
        result.push('\0');
    }
    Ok(result)
}

pub struct Listing(PathBuf);
impl Task for Listing {
    type Output = String;
    type JsValue = String;
    fn compute(&mut self) -> Result<String> {
        list(&self.0).map_err(io_error)
    }
    fn resolve(&mut self, _: Env, output: String) -> Result<String> {
        trace!("directory");
        Ok(output)
    }
}

#[napi]
pub fn directory(path: String) -> AsyncTask<Listing> {
    AsyncTask::new(Listing(path.into()))
}

// The extension generates "<literal>_<14 ASCII digits><literal>". General
// glob syntax stays in the original extension. Do not retain a stale index.
pub struct Revisions {
    folder: PathBuf,
    prefix: String,
    suffix: String,
}

impl Revisions {
    fn read(&self, stop_after_first: bool) -> Result<Vec<String>> {
        let mut matches = Vec::new();
        let width = self.prefix.len() + 14 + self.suffix.len();
        for entry in fs::read_dir(&self.folder).map_err(io_error)? {
            let name = entry.map_err(io_error)?.file_name();
            let Some(name) = name.to_str() else { continue };
            if name.len() == width
                && name.starts_with(&self.prefix)
                && name.ends_with(&self.suffix)
                && name.as_bytes()[self.prefix.len()..self.prefix.len() + 14]
                    .iter()
                    .all(u8::is_ascii_digit)
            {
                matches.push(name.to_owned());
                if stop_after_first {
                    break;
                }
            }
        }
        matches.sort_unstable();
        Ok(matches)
    }
}

impl Task for Revisions {
    type Output = Vec<String>;
    type JsValue = Vec<String>;
    fn compute(&mut self) -> Result<Self::Output> {
        self.read(false)
    }
    fn resolve(&mut self, _: Env, output: Self::Output) -> Result<Self::JsValue> {
        trace!("revisions");
        Ok(output)
    }
}

#[napi]
pub fn revisions(folder: String, prefix: String, suffix: String) -> AsyncTask<Revisions> {
    AsyncTask::new(Revisions {
        folder: folder.into(),
        prefix,
        suffix,
    })
}

// Only used to preserve the existing synchronous original-snapshot check.
#[napi]
pub fn has_revision(folder: String, prefix: String, suffix: String) -> Result<bool> {
    Ok(!Revisions {
        folder: folder.into(),
        prefix,
        suffix,
    }
    .read(true)?
    .is_empty())
}

// Preserve the existing creation-time policy. The extension rechecks each
// proposed deletion against the current file before making any changes.
pub struct Expiry {
    paths: Vec<String>,
    cutoff: f64,
}
impl Task for Expiry {
    type Output = Vec<u32>;
    type JsValue = Vec<u32>;
    fn compute(&mut self) -> Result<Vec<u32>> {
        let mut expired = Vec::new();
        #[cfg(windows)]
        {
            // Directory enumeration provides creation times without further I/O.
            let mut dirs = std::collections::HashMap::<
                &Path,
                std::collections::HashMap<&std::ffi::OsStr, u32>,
            >::new();
            for (i, file) in self.paths.iter().enumerate() {
                let p = Path::new(file);
                if let (Some(dir), Some(name)) = (p.parent(), p.file_name()) {
                    dirs.entry(dir).or_default().insert(name, i as u32);
                }
            }
            for (dir, mut names) in dirs {
                for entry in fs::read_dir(dir).map_err(io_error)? {
                    let entry = entry.map_err(io_error)?;
                    if let Some(i) = names.remove(entry.file_name().as_os_str()) {
                        if old(entry.metadata(), self.cutoff) {
                            expired.push(i);
                        }
                    }
                    if names.is_empty() {
                        break;
                    }
                }
            }
        }
        #[cfg(not(windows))]
        for (i, file) in self.paths.iter().enumerate() {
            if old(fs::symlink_metadata(file), self.cutoff) {
                expired.push(i as u32);
            }
        }
        Ok(expired)
    }
    fn resolve(&mut self, _: Env, output: Vec<u32>) -> Result<Vec<u32>> {
        trace!("history");
        Ok(output)
    }
}

fn old(info: io::Result<fs::Metadata>, cutoff: f64) -> bool {
    info.ok()
        .filter(|m| m.is_file())
        .and_then(|m| m.created().ok())
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .is_some_and(|d| d.as_secs_f64() * 1000.0 < cutoff)
}

#[napi]
pub fn expired(paths: Vec<String>, cutoff: f64) -> AsyncTask<Expiry> {
    AsyncTask::new(Expiry { paths, cutoff })
}

// Only the host's explicit revision list is eligible. Never remove a directory,
// follow a link, or change file permissions. Re-stat immediately before removal.
// Return unresolved indices for a bounded retry in the extension. Sleeping in a
// libuv worker would hold up unrelated I/O.
pub struct Prune {
    revisions: Vec<String>,
    cutoff: f64,
}

fn prune_one(path: &Path, cutoff: f64) -> io::Result<()> {
    let meta = fs::symlink_metadata(path)?;
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if meta.file_attributes() & 0x400 != 0 {
            return Ok(());
        }
    }
    if old(Ok(meta), cutoff) {
        fs::remove_file(path)?;
    }
    Ok(())
}

impl Task for Prune {
    type Output = Vec<u32>;
    type JsValue = Vec<u32>;
    fn compute(&mut self) -> Result<Self::Output> {
        let mut pending = Vec::new();
        for (i, file) in self.revisions.iter().enumerate() {
            if let Err(error) = prune_one(Path::new(file), self.cutoff) {
                if error.kind() != io::ErrorKind::NotFound {
                    pending.push(i as u32);
                }
            }
        }
        Ok(pending)
    }
    fn resolve(&mut self, _: Env, output: Self::Output) -> Result<Self::JsValue> {
        trace!("prune");
        Ok(output)
    }
}

#[napi]
pub fn prune(revisions: Vec<String>, cutoff: f64) -> Result<AsyncTask<Prune>> {
    if !cutoff.is_finite() || cutoff <= 0.0 || revisions.iter().any(|p| !Path::new(p).is_absolute())
    {
        return Err(Error::from_reason("Invalid history batch"));
    }
    Ok(AsyncTask::new(Prune { revisions, cutoff }))
}

// Only count records in the existing porcelain output. Git owns all state.
#[napi]
pub fn status_count(bytes: &[u8]) -> u32 {
    trace!("git");
    let mut count = 0;
    for pos in memchr::memchr2_iter(b'\r', b'\n', bytes) {
        if bytes[pos] != b'\n' || pos == 0 || bytes[pos - 1] != b'\r' {
            count += 1;
        }
    }
    count
}

// Keep the original stdout blocks available for Git Graph's error handler.
// On success borrow them directly, including the CRLF case across reads.
#[napi]
pub fn status_blocks(blocks: Vec<napi::bindgen_prelude::BufferSlice<'_>>) -> f64 {
    let mut lines = 0_u64;
    let mut cr = false;
    for part in blocks {
        if part.is_empty() {
            continue;
        }
        lines += u64::from(status_count(&part));
        if cr && part[0] == b'\n' {
            lines -= 1;
        }
        cr = part.last() == Some(&b'\r');
    }
    lines as f64
}

// Filter complete ripgrep records before readline allocates strings. Keep the
// first fragment of a continued path, the last partial path, CRs, and Unicode
// for Theia. Exact matches are a subset of subsequence matches.
#[napi]
pub fn candidates(
    bytes: &[u8],
    words: Vec<String>,
    continued: bool,
) -> Option<napi::bindgen_prelude::Buffer> {
    trace!("search");
    if words.is_empty() || words.iter().any(|s| !s.is_ascii() || s.is_empty()) {
        return None;
    }
    let mut start = 0;
    let mut keep = 0;
    let mut result = Vec::new();
    for end in memchr::memchr_iter(b'\n', bytes) {
        let row = &bytes[start..end];
        if !(start == 0 && continued)
            && row.is_ascii()
            && !row.contains(&b'\r')
            && words.iter().any(|word| !subsequence(row, word.as_bytes()))
        {
            result.extend_from_slice(&bytes[keep..start]);
            keep = end + 1;
        }
        start = end + 1;
    }
    if keep == 0 {
        return None;
    }
    result.extend_from_slice(&bytes[keep..]);
    Some(result.into())
}

fn subsequence(mut row: &[u8], query: &[u8]) -> bool {
    for &byte in query {
        let Some(pos) = memchr::memchr2(byte.to_ascii_uppercase(), byte.to_ascii_lowercase(), row)
        else {
            return false;
        };
        row = &row[pos + 1..];
    }
    true
}

// Only populate an empty, private staging directory. JS owns the atomic
// publication. Symlinks and special files stay on the original path.
pub struct Theme {
    source: PathBuf,
    stage: PathBuf,
}
fn collect(source: &Path, target: &Path, files: &mut Vec<(PathBuf, PathBuf)>) -> io::Result<()> {
    for entry in fs::read_dir(source)? {
        let entry = entry?;
        let dest = target.join(entry.file_name());
        let kind = entry.file_type()?;
        if kind.is_dir() {
            fs::create_dir(&dest)?;
            collect(&entry.path(), &dest, files)?;
        } else if kind.is_file() {
            files.push((entry.path(), dest));
        } else {
            return Err(io::ErrorKind::Unsupported.into());
        }
    }
    Ok(())
}
impl Task for Theme {
    type Output = ();
    type JsValue = ();
    fn compute(&mut self) -> Result<()> {
        let mut files = Vec::new();
        collect(&self.source, &self.stage, &mut files).map_err(io_error)?;
        std::thread::scope(|scope| {
            let mut workers = Vec::new();
            for batch in files.chunks(files.len().div_ceil(4).max(1)) {
                workers.push(
                    std::thread::Builder::new()
                        .spawn_scoped(scope, move || -> io::Result<()> {
                            for (from, to) in batch {
                                fs::copy(from, to)?;
                            }
                            Ok(())
                        })
                        .map_err(io_error)?,
                );
            }
            for job in workers {
                job.join()
                    .map_err(|_| Error::from_reason("Theme worker failed"))?
                    .map_err(io_error)?;
            }
            Ok(())
        })
    }
    fn resolve(&mut self, _: Env, _: ()) -> Result<()> {
        trace!("theme");
        Ok(())
    }
}

#[napi]
pub fn copy_theme(source: String, stage: String) -> AsyncTask<Theme> {
    AsyncTask::new(Theme {
        source: source.into(),
        stage: stage.into(),
    })
}
