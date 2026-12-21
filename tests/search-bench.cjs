// SPDX-License-Identifier: MIT
// Fresh process per sample. Run from repository root. No paths or file data in results.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { buildService, service, uri } = require('./search-fixture.cjs');
const root = path.resolve(process.env.CHEFO_BENCH_TREE || 'framework');
const modes = ['theia','js','rust'];
const queries = ['noSuchName9999','flsrchsvc','file-search-service','backend module','main','a'];
const rounds = Number(process.env.CHEFO_BENCH_ROUNDS || 5);

async function sample(mode) {
    const instance = service(mode);
    const options = { rootUris: [uri(root)], limit: 200 };
    const timings = {};
    const counts = {};
    const search = async q => {
        const t = performance.now();
        const matches = await instance.find(q, options);
        return [performance.now()-t, matches.length];
    };
    const [firstMs] = await search(queries[0]);
    const startMemory = process.memoryUsage.rss();
    const cpu = process.cpuUsage();
    const start = performance.now();
    for (let i=0; i<3; i++) {
        for (const q of queries) {
            const [duration, count] = await search(q);
            (timings[q] ??= []).push(duration);
            counts[q] = count;
        }
    }
    const wallMs = performance.now()-start;
    const { user, system } = process.cpuUsage(cpu);
    const peakKiB = process.resourceUsage().maxRSS;
    return { firstMs, wallMs, cpuMs:(user+system)/1000, startMemory, peakKiB, timings, counts };
}

if (process.argv[2]) {
    sample(process.argv[2]).then(result=>console.log(JSON.stringify(result)));
} else {
    if (process.env.CHEFO_DISABLE_RUST_SEARCH === '1') { throw Error('Acceleration is disabled'); }
    const files = execFileSync(require('@vscode/ripgrep').rgPath,
        ['--files','--hidden','--case-sensitive','--no-require-git','--no-config','--glob','!.git'],
        {cwd:root,maxBuffer:64*1024*1024}).toString().split('\n').length-1;
    if (!files) { throw Error('Use a populated test tree'); }
    buildService();
    const samples = {theia:[], js:[], rust:[]};
    for (let i=0; i<rounds; i++) {
        for (const mode of [...modes.slice(i%3), ...modes.slice(0,i%3)]) {
            const row = JSON.parse(execFileSync(process.execPath, [__filename,mode], {encoding:'utf8'}));
            require('node:assert/strict').deepEqual(row.counts, samples.theia[0]?.counts ?? row.counts);
            samples[mode].push(row);
        }
    }
    const median = values => {
        const sorted = [...values].sort((a,b)=>a-b);
        return +((sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2).toFixed(2);
    };
    const summary = {};
    for (const [mode, rows] of Object.entries(samples)) {
        summary[mode] = Object.fromEntries(['firstMs','wallMs','cpuMs','peakKiB'].map(k=>[k,median(rows.map(row=>row[k]))]));
        for (const q of queries) { summary[mode][q] = median(rows.flatMap(row=>row.timings[q])); }
    }
    const data = { platform:process.platform, arch:process.arch, node:process.version, files, rounds, summary, samples };
    fs.writeFileSync('artifacts/search-'+(process.env.CHEFO_REPORT || process.arch)+'.json',JSON.stringify(data,null,2));
    console.log(files, JSON.stringify(summary,null,2));
}
