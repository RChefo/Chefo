// SPDX-License-Identifier: MIT
// Isolated benchmark. Use the same ignore version and file-selection switches
// as ripgrep 15. No directory cache and no writes to the scanned tree.
use ignore::{overrides::OverrideBuilder, WalkBuilder, WalkState};
use napi::{bindgen_prelude::AsyncTask, Env, Error, Result, Task};
use napi_derive::napi;
use std::path::PathBuf;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};

pub struct Enumeration {
    root: PathBuf,
    globs: Vec<String>,
    respect: bool,
    parallel: bool,
    cancelled: Arc<AtomicBool>,
}

impl Task for Enumeration {
    type Output = Option<String>;
    type JsValue = Option<String>;
    fn compute(&mut self) -> Result<Self::Output> {
        let mut overrides = OverrideBuilder::new(&self.root);
        for pattern in &self.globs {
            if overrides.add(pattern).is_err() {
                return Ok(None);
            }
        }
        let Ok(rules) = overrides.build() else {
            return Ok(None);
        };
        let mut builder = WalkBuilder::new(&self.root);
        builder
            .current_dir(&self.root)
            .standard_filters(self.respect)
            .hidden(false)
            .require_git(false)
            .overrides(rules);
        if self.respect {
            builder.add_custom_ignore_filename(".rgignore");
        }
        if self.parallel {
            // Bound workers and total result size per request. This measures
            // lock contention as well as the benefit of concurrent reads.
            let data = Mutex::new(String::new());
            let cancel = &self.cancelled;
            let root = &self.root;
            builder.threads(4).build_parallel().run(|| {
                let data = &data;
                Box::new(move |entry| {
                    if cancel.load(Ordering::Relaxed) {
                        return WalkState::Quit;
                    }
                    let stop = || {
                        cancel.store(true, Ordering::Relaxed);
                        WalkState::Quit
                    };
                    let Ok(item) = entry else { return stop() };
                    if !item.file_type().is_some_and(|kind| kind.is_file()) {
                        return WalkState::Continue;
                    }
                    let Some(s) = item.path().strip_prefix(root).ok().and_then(|p| p.to_str())
                    else {
                        return stop();
                    };
                    let Ok(mut batch) = data.lock() else {
                        return stop();
                    };
                    if s.contains(['\n', '\r']) || batch.len() + s.len() >= 4_194_304 {
                        return stop();
                    }
                    batch.push_str(s);
                    batch.push('\n');
                    WalkState::Continue
                })
            });
            if cancel.load(Ordering::Relaxed) {
                return Ok(None);
            }
            return Ok(data.into_inner().ok());
        }
        let mut data = String::new();
        for next in builder.build() {
            if self.cancelled.load(Ordering::Relaxed) {
                return Ok(None);
            }
            let Ok(item) = next else { return Ok(None) };
            if !item.file_type().is_some_and(|kind| kind.is_file()) {
                continue;
            }
            let Ok(relative) = item.path().strip_prefix(&self.root) else {
                return Ok(None);
            };
            let Some(s) = relative.to_str() else {
                return Ok(None);
            };
            if s.contains(['\n', '\r']) || data.len() + s.len() > 4_194_304 {
                return Ok(None);
            }
            data.push_str(s);
            data.push('\n');
        }
        Ok(Some(data))
    }

    fn resolve(&mut self, _: Env, result: Self::Output) -> Result<Self::JsValue> {
        Ok(result)
    }
}

#[napi]
pub struct Request(Arc<AtomicBool>);
#[napi]
impl Request {
    #[napi(constructor)]
    pub fn new() -> Self {
        Self(Arc::new(AtomicBool::new(false)))
    }
    #[napi]
    pub fn cancel(&self) {
        self.0.store(true, Ordering::Relaxed);
    }
    #[napi]
    pub fn files(
        &self,
        path: String,
        globs: Vec<String>,
        respect: bool,
        parallel: Option<bool>,
    ) -> Result<AsyncTask<Enumeration>> {
        let root = PathBuf::from(path);
        if !root.is_absolute() {
            return Err(Error::from_reason("An absolute root is required"));
        }
        Ok(AsyncTask::new(Enumeration {
            root,
            globs,
            respect,
            parallel: parallel.unwrap_or(false),
            cancelled: self.0.clone(),
        }))
    }
}
