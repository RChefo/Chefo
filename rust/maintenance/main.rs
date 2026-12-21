// SPDX-License-Identifier: MIT
#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]
mod history;
use std::{
    env, fs, io,
    path::{Path, PathBuf},
    process::Command,
    thread,
    time::Duration,
};

#[cfg(windows)]
fn snapshot(src: &Path, dest: &Path) -> io::Result<()> {
    fs::create_dir_all(dest)?;
    for entry in fs::read_dir(src)? {
        let item = entry?;
        let to = dest.join(item.file_name());
        let ty = item.file_type()?;
        if ty.is_dir() {
            snapshot(&item.path(), &to)?;
        } else if ty.is_file() {
            fs::copy(item.path(), to)?;
        } else {
            return Err(io::Error::other("Unsupported installation link"));
        }
    }
    Ok(())
}

#[cfg(target_os = "macos")]
fn swap(a: &Path, b: &Path) -> io::Result<()> {
    use std::{ffi::CString, os::unix::ffi::OsStrExt};
    extern "C" {
        fn renamex_np(a: *const std::ffi::c_char, b: *const std::ffi::c_char, flags: u32) -> i32;
    }
    let a = CString::new(a.as_os_str().as_bytes())?;
    let b = CString::new(b.as_os_str().as_bytes())?;
    // Darwin RENAME_SWAP is atomic on one volume. Both C strings live through the call.
    if unsafe { renamex_np(a.as_ptr(), b.as_ptr(), 2) } == 0 {
        Ok(())
    } else {
        Err(io::Error::last_os_error())
    }
}

// Check the installed executable, not just the installer's exit code. The
// version path in cli-usage.js exits before opening a user profile or window.
fn installed_version(exe: &Path, stage: &Path) -> io::Result<()> {
    let expected = fs::read_to_string(stage.join("prepared"))?;
    let output = Command::new(exe)
        .arg("--version")
        .env_remove("NODE_OPTIONS")
        .env_remove("ELECTRON_RUN_AS_NODE")
        .output()?;
    if output.status.success() && String::from_utf8_lossy(&output.stdout).trim() == expected.trim()
    {
        Ok(())
    } else {
        Err(io::Error::other("Installed version mismatch"))
    }
}

fn launch(exe: &Path, profile: &Path) -> io::Result<()> {
    let mut cmd = Command::new(exe);
    cmd.arg("--electronUserData")
        .arg(profile)
        .current_dir(profile);
    #[cfg(target_os = "macos")]
    cmd.arg(format!("--user-data-dir={}", profile.display()));
    cmd.env_remove("NODE_OPTIONS")
        .env_remove("ELECTRON_RUN_AS_NODE");
    cmd.spawn().map(|_| ())
}

fn apply(target: &Path, profile: &Path, stage: &Path) -> io::Result<()> {
    let marker = profile.join("chefo-update-failed");
    // Only the original app can grant the final hand-off during a normal quit.
    for _ in 0..600 {
        if stage.join("cancel").exists() {
            return Ok(());
        }
        if stage.join("approved").exists() {
            break;
        }
        thread::sleep(Duration::from_millis(200));
    }
    if !stage.join("approved").exists() {
        return Ok(());
    }
    thread::sleep(Duration::from_millis(1500));
    #[cfg(windows)]
    {
        let exe = target.join("Chefo.exe");
        let backup = stage.join("previous");
        if !backup.join("resources/app.asar").is_file() || !backup.join("Chefo.exe").is_file() {
            return Err(io::ErrorKind::InvalidInput.into());
        }
        let status = Command::new(stage.join("package.exe"))
            .args(["--updated", "/S", "/currentuser"])
            .status();
        if status.is_ok_and(|s| s.success())
            && exe.is_file()
            && target.join("resources/app.asar").is_file()
            && installed_version(&exe, stage).is_ok()
            && launch(&exe, profile).is_ok()
        {
            let _ = fs::remove_dir_all(&backup);
        } else {
            fs::write(
                marker,
                b"Windows setup failed. The previous files were retained.",
            )?;
            snapshot(&backup, target)?;
            launch(&exe, profile)?;
        }
        let _ = fs::remove_file(stage.join("package.exe"));
    }
    #[cfg(target_os = "macos")]
    {
        let incoming = stage.join("Chefo.app");
        let exe = target.join("Contents/MacOS/Chefo");
        let success = swap(target, &incoming).and_then(|_| {
            installed_version(&exe, stage)
                .and_then(|_| launch(&exe, profile))
                .or_else(|err| {
                    swap(target, &incoming)?;
                    Err(err)
                })
        });
        if success.is_err() {
            fs::write(
                marker,
                b"The new Mac application could not start. The previous bundle was retained.",
            )?;
            launch(&exe, profile)?;
        } else {
            let _ = fs::remove_dir_all(incoming);
        }
        let _ = fs::remove_file(stage.join("package.dmg"));
        let _ = fs::remove_file(env::current_exe()?);
    }
    fs::write(stage.join("finished"), b"done")
}

fn main() -> io::Result<()> {
    let mut args = env::args_os().skip(1);
    let op = args.next().unwrap_or_default();
    if op == "history" {
        let cutoff = args
            .next()
            .and_then(|v| v.to_str()?.parse().ok())
            .ok_or(io::ErrorKind::InvalidInput)?;
        return history::run(cutoff);
    }
    let target = PathBuf::from(args.next().ok_or(io::ErrorKind::InvalidInput)?);
    let profile = PathBuf::from(args.next().ok_or(io::ErrorKind::InvalidInput)?);
    let stage = PathBuf::from(args.next().ok_or(io::ErrorKind::InvalidInput)?);
    if !target.is_absolute()
        || !stage.is_absolute()
        || !profile.is_absolute()
        || !stage.join("prepared").is_file()
    {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    #[cfg(windows)]
    if op == "backup"
        && target.join("Chefo.exe").is_file()
        && target.join("resources/app.asar").is_file()
    {
        return snapshot(&target, &stage.join("previous"));
    }
    if op != "install"
        || fs::canonicalize(env::current_exe()?)?.parent()
            != Some(fs::canonicalize(&stage)?.as_path())
    {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    apply(&target, &profile, &stage)
}
