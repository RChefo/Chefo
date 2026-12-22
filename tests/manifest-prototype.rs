// SPDX-License-Identifier: MIT
// Experimental only. No cache, filesystem mutations or third-party parser.
use napi::{bindgen_prelude::AsyncTask, Env, Result, Task};
use napi_derive::napi;
use std::{fs, path::Path};

pub struct Manifests(Vec<String>);

fn read(directory: &str) -> Option<String> {
    let root = Path::new(directory);
    if root.join("package.json").try_exists().ok()?
        || root.join("package/package.json").try_exists().ok()?
        || !root.join("extension.vsixmanifest").is_file()
    {
        return None;
    }
    let path = root.join("extension/package.json");
    if fs::metadata(&path).ok()?.len() > 2_097_152 {
        return None;
    }
    fs::read_to_string(path).ok()
}
impl Task for Manifests {
    type Output = Vec<Option<String>>;
    type JsValue = Vec<Option<String>>;
    fn compute(&mut self) -> Result<Self::Output> {
        Ok(self.0.iter().map(|p| read(p)).collect())
    }
    fn resolve(&mut self, _: Env, data: Self::Output) -> Result<Self::JsValue> {
        Ok(data)
    }
}

#[napi]
pub fn manifests(directories: Vec<String>) -> AsyncTask<Manifests> {
    AsyncTask::new(Manifests(directories))
}
