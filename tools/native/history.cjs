// SPDX-License-Identifier: MIT
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const jobs = new Map();

// Capture the original synchronously. Deferring the source read until after a
// save would change which version is restored. Publish only a complete copy.
function copy(source, target, timeout) {
    const tmp = path.join(path.dirname(target), '.chefo-'+require('node:crypto').randomUUID());
    try {
        fs.copyFileSync(source,tmp,fs.constants.COPYFILE_EXCL);
        if (timeout?.isTimedOut()) { throw Error('Snapshot timed out'); }
        fs.renameSync(tmp,target);
        return true;
    } catch (error) {
        try { fs.unlinkSync(tmp); } catch (e) { if (e.code!=='ENOENT') { throw e; } }
        throw error;
    }
}

async function scan(files, cutoff) {
    const expired = [];
    let i = 0;
    await Promise.all(Array.from({length:Math.min(files.length,6)}, async ()=>{
        while (i < files.length) {
            const index = i++;
            const stat = await fs.promises.lstat(files[index]).catch(()=>undefined);
            if (stat?.isFile() && stat.birthtimeMs < cutoff) { expired.push(index); }
        }
    }));
    return expired;
}

function native(files, cutoff, helper) {
    return new Promise((resolve,reject)=>{
        const child = spawn(helper,['history',String(Math.floor(cutoff))],{
            windowsHide:true,stdio:['pipe','pipe','ignore'],timeout:30000
        });
        let data = '';
        child.on('error',reject);
        child.stdin.on('error',reject);
        child.stdout.on('data',chunk=>{data+=chunk;});
        child.on('close',code=>{
            if (code!==0 || !/^(\d+\n)*$/.test(data)) { return reject(Error('History scan failed')); }
            const indices = data.trim() ? data.trim().split('\n').map(Number) : [];
            if (indices.some(i=>i>=files.length)) { return reject(Error('Invalid history result')); }
            resolve(indices);
        });
        child.stdin.end(files.join('\0')+'\0');
    });
}

async function purge(files,cutoff) {
    const dir = process.env.CHEFO_NATIVE_DIR;
    const helper = dir && path.join(dir,process.platform==='win32'?'chefo-helper.exe':'chefo-helper');
    let indices;
    if (helper && files.length>=512 && cutoff>0 && process.env.CHEFO_DISABLE_RUST_HISTORY!=='1') {
        if (process.env.CHEFO_DISABLE_NATIVE_HISTORY!=='1' && files.every(file=>file.isWellFormed())) {
            try { indices=await require(path.join(dir,'chefo_services.node')).expired(files,cutoff); }
            catch { /* Older installations may have only the standalone scanner. */ }
        }
        indices ??= await native(files,cutoff,helper).catch(()=>scan(files,cutoff));
    } else { indices=await scan(files,cutoff); }
    for (const i of indices) {
        // Recheck in the owning process. A newer file may have replaced a candidate.
        try {
            const stat = await fs.promises.lstat(files[i]);
            if (stat.isFile() && stat.birthtimeMs<cutoff) { await fs.promises.unlink(files[i]); }
        } catch (e) { if (e.code!=='ENOENT') { throw e; } }
    }
}

// Save All can enqueue hundreds of unrelated patterns at once. Limit the
// number of concurrent filesystem scans (and therefore helper processes).
// A save during a scan gets one more turn behind other pending patterns.
const active = new Set();
let scheduled = false;
function wake() {
    if (scheduled || active.size >= 2 || !jobs.size) { return; }
    scheduled = true;
    setImmediate(() => {
        scheduled = false;
        for (const [key, work] of jobs) {
            if (active.size >= 2) { break; }
            if (active.has(key)) { continue; }
            jobs.delete(key);
            active.add(key);
            work().catch(() => console.warn('Local History cleanup deferred until the next save.'))
                .finally(() => { active.delete(key); wake(); });
        }
    });
}
function schedule(controller, settings, pattern) {
    const key = JSON.stringify([settings.historyPath, pattern]);
    if (!(settings.daysLimit > 0)) { jobs.delete(key); return; }
    jobs.set(key, async () => {
        const files = await controller.getHistoryFiles(pattern,settings,true);
        if (files?.length && settings.daysLimit > 0) {
            await purge(files,Date.now()-settings.daysLimit*86400000);
        }
    });
    wake();
}
module.exports = { copy, scan, native, purge, schedule };
