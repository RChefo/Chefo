// SPDX-License-Identifier: MIT
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const jobs = new Map();

function revisionQuery(pattern,cwd) {
    const dir=process.env.CHEFO_NATIVE_DIR;
    if (!dir || process.env.CHEFO_DISABLE_RUST_HISTORY==='1' || process.env.CHEFO_DISABLE_NATIVE_HISTORY==='1' ||
        process.env.CHEFO_DISABLE_REVISION_INDEX==='1' || !pattern || !path.isAbsolute(cwd) ||
        !pattern.isWellFormed() || !cwd.isWellFormed()) { return; }
    const parts=path.basename(pattern).split('[0-9]'.repeat(14));
    if (parts.length!==2 || !parts[0].endsWith('_')) { return; }
    const folder=path.resolve(cwd,path.dirname(pattern));
    const literal=folder+parts.join('');
    if (/[*?{}[\]()!+|]/.test(literal) || (process.platform!=='win32' && literal.includes('\\')) ||
        /^[\\/]{2}/.test(pattern) || /^[\\/]{2}/.test(folder) || pattern.split(/[\\/]/).includes('..')) { return; }
    try { return {addon:require(path.join(dir,'chefo_services.node')),folder,parts}; }
    catch { return; }
}

function hasRevision(pattern,cwd) {
    const query=revisionQuery(pattern,cwd);
    if (!query) { return; }
    try { return query.addon.hasRevision(query.folder,...query.parts); }
    catch { return; }
}

async function revisions(pattern,cwd) {
    const query=revisionQuery(pattern,cwd);
    if (!query) { return; }
    try {
        const names=await query.addon.revisions(query.folder,...query.parts);
        const prefix=path.join(query.folder,path.sep).split(path.sep).join('/');
        return names.map(name=>prefix+name);
    } catch { return; }
}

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

async function purge(files,cutoff,dir=process.env.CHEFO_NATIVE_DIR) {
    const helper = dir && path.join(dir,process.platform==='win32'?'chefo-helper.exe':'chefo-helper');
    let indices, addon;
    if (helper && files.length>=512 && cutoff>0 && process.env.CHEFO_DISABLE_RUST_HISTORY!=='1') {
        if (process.env.CHEFO_DISABLE_NATIVE_HISTORY!=='1' && files.every(file=>file.isWellFormed())) {
            try {
                addon=require(path.join(dir,'chefo_services.node'));
                indices=await addon.expired(files,cutoff);
            } catch { addon=undefined; }
        }
        indices ??= await native(files,cutoff,helper).catch(()=>scan(files,cutoff));
    } else { indices=await scan(files,cutoff); }
    let pending=indices.map(i=>files[i]);
    if (addon?.prune && pending.length>=16 && process.env.CHEFO_DISABLE_NATIVE_PRUNE!=='1') {
        try {
            const missed=await addon.prune(pending,cutoff);
            pending=missed.map(i=>pending[i]);
        } catch { /* Recheck all remaining candidates on the portable path. */ }
    }
    await removeExpired(pending,cutoff);
}

// A busy revision must not starve other files. Recheck the expiration policy
// after each backoff in case another save replaced the snapshot.
async function removeExpired(pending,cutoff) {
    let failure;
    const waits=[0,50,150,400];
    for (const wait of waits) {
        if (!pending.length) { break; }
        if (wait) { await new Promise(resolve=>setTimeout(resolve,wait)); }
        const busy=[];
        for (const file of pending) {
            try {
                const stat = await fs.promises.lstat(file);
                if (stat.isFile() && stat.birthtimeMs<cutoff) { await fs.promises.unlink(file); }
            } catch (e) {
                if (e.code==='ENOENT') { continue; }
                if (e.code==='EBUSY' && wait!==waits.at(-1)) { busy.push(file); }
                else { failure??=e; }
            }
        }
        pending=busy;
    }
    if (failure) { throw failure; }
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
module.exports = { copy, scan, native, purge, schedule, hasRevision, revisions };
