// SPDX-License-Identifier: MIT
// Isolate the copy step in Local History 1.8.1. No VS Code API, saves or real user files.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const methods = {
    atomic: require('../tools/native/history.cjs').copy,
    buffered: (src,dst)=>fs.writeFileSync(dst,fs.readFileSync(src)),
    native: (src,dst)=>fs.copyFileSync(src,dst),
    async: (src,dst)=>fs.promises.copyFile(src,dst)
};
const median = values => values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)];

async function probe(mode, file) {
    const target = file+'.copy';
    const latencies = [];
    const cpu = process.cpuUsage();
    const start = performance.now();
    let maxBlock = 0;
    for (let i=0;i<7;i++) {
        const t = performance.now();
        const promise = methods[mode](file,target);
        maxBlock = Math.max(maxBlock, performance.now()-t);
        await promise;
        latencies.push(performance.now()-t);
        fs.unlinkSync(target);
    }
    const elapsed = performance.now()-start;
    const used = process.cpuUsage(cpu);
    const peakKiB = process.resourceUsage().maxRSS;
    await methods[mode](file,target);
    assert.ok(fs.readFileSync(file).equals(fs.readFileSync(target)));
    fs.unlinkSync(target);
    console.log(JSON.stringify({ medianMs:median(latencies), maxBlock, elapsed, cpuMs:(used.user+used.system)/1000, peakKiB }));
}

if (process.argv[2]) {
    probe(process.argv[2],process.argv[3]).catch(err=>{console.error(err);process.exitCode=1;});
} else {
    const src = fs.readFileSync('vendor/productivity/xyz.local-history/extension/out/src/history.controller.js','utf8');
    assert.ok(src.includes("require('./chefo-history.cjs').copy(source,target,timeout)"));
    const directory = fs.mkdtempSync(path.join(os.tmpdir(),'chefo-snapshot-'));
    const file = path.join(directory,'fixture');
    const samples = {};
    try {
        const modes = Object.keys(methods);
        for (const mib of [1,16]) {
            fs.writeFileSync(file, Buffer.alloc(mib*1024*1024, 0x61));
            samples[mib]={};
            for (let i=0;i<5;i++) {
                for (const mode of [...modes.slice(i%modes.length),...modes.slice(0,i%modes.length)]) {
                    const data = JSON.parse(execFileSync(process.execPath,[__filename,mode,file]));
                    (samples[mib][mode] ??= []).push(data);
                }
            }
            for (const [mode,rows] of Object.entries(samples[mib])) {
                const summary = Object.fromEntries(Object.keys(rows[0]).map(k=>[k,+median(rows.map(r=>r[k])).toFixed(2)]));
                console.log(mib, mode,JSON.stringify(summary));
            }
        }
        fs.mkdirSync('artifacts',{recursive:true});
        fs.writeFileSync('artifacts/snapshot-'+process.platform+'-'+process.arch+'.json',JSON.stringify(samples,null,2));
    } finally { fs.rmSync(directory,{force:true,recursive:true}); }
}
