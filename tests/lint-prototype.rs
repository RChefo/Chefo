// SPDX-License-Identifier: MIT
//! Experiment only. Skip parents without potential ESLint configuration.
//! Re-enter the JS resolver at the first ambiguous folder, including packages.
use napi::{bindgen_prelude::AsyncTask, Env, Result, Task};
use napi_derive::napi;
use std::{fs, path::Path};

pub struct Locate(String, bool);

fn classify(dir: &Path, direct: bool) -> Option<bool> {
    for row in fs::read_dir(dir).ok()? {
        let name = row.ok()?.file_name();
        if !matches!(
            name.as_encoded_bytes().first(),
            Some(b'.' | b'e' | b'E' | b'p' | b'n')
        ) {
            continue;
        }
        let s = name.to_str()?;
        if matches!(s, "package.json" | "node_modules") {
            return None;
        }
        let lower = s.to_ascii_lowercase();
        if !direct {
            if ["eslint.config.", ".eslintrc", ".eslintignore"]
                .iter()
                .any(|p| lower.starts_with(p))
            {
                return None;
            }
        } else if matches!(lower.as_str(), ".eslintignore" | ".eslintrc")
            || lower.strip_prefix(".eslintrc.").is_some_and(|tail| {
                !tail.is_empty() && !tail.contains(['\r', '\n', '\u{2028}', '\u{2029}'])
            })
            || lower
                .strip_prefix("eslint.config.")
                .is_some_and(|ext| matches!(ext, "js" | "ts" | "cjs" | "cts" | "mjs" | "mts"))
        {
            return Some(true);
        }
    }
    Some(false)
}

impl Task for Locate {
    type Output = Option<String>;
    type JsValue = Option<String>;
    fn compute(&mut self) -> Result<Self::Output> {
        for dir in Path::new(&self.0).ancestors().skip(1) {
            match classify(dir, self.1) {
                None => return Ok(Some(dir.to_string_lossy().into_owned())),
                Some(true) => return Ok(Some(String::new())),
                Some(false) => {}
            }
        }
        Ok(None)
    }
    fn resolve(&mut self, _: Env, result: Self::Output) -> Result<Self::JsValue> {
        Ok(result)
    }
}

#[napi]
pub fn locate(path: String, direct: bool) -> AsyncTask<Locate> {
    AsyncTask::new(Locate(path, direct))
}
