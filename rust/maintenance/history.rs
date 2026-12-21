// SPDX-License-Identifier: MIT
// Read-only scan. The parent alone owns the exclusion and expiry policy.
// On Windows DirEntry caches creation time from the directory listing.
use std::{
    collections::HashMap,
    ffi::OsStr,
    fs,
    io::{self, Read, Write},
    path::Path,
    time::UNIX_EPOCH,
};

pub fn run(cutoff_ms: u128) -> io::Result<()> {
    let mut input = String::new();
    io::stdin()
        .take(16 * 1024 * 1024 + 1)
        .read_to_string(&mut input)?;
    if input.len() > 16 * 1024 * 1024 || !input.ends_with('\0') {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    let mut dirs = HashMap::<&Path, HashMap<&OsStr, usize>>::new();
    for (i, file) in input.split_terminator('\0').enumerate() {
        let p = Path::new(file);
        if let (Some(dir), Some(name)) = (p.parent(), p.file_name()) {
            dirs.entry(dir).or_default().insert(name, i);
        }
    }
    let mut out = io::BufWriter::new(io::stdout().lock());
    for (dir, mut names) in dirs {
        for item in fs::read_dir(dir)? {
            let entry = item?;
            let Some(i) = names.remove(entry.file_name().as_os_str()) else {
                continue;
            };
            let Ok(info) = entry.metadata() else { continue };
            if info.is_file()
                && info
                    .created()
                    .ok()
                    .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                    .is_some_and(|age| age.as_millis() < cutoff_ms)
            {
                writeln!(out, "{i}")?;
            }
            if names.is_empty() {
                break;
            }
        }
    }
    out.flush()
}
