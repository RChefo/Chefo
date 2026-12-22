// SPDX-License-Identifier: MIT
// Direct controls for process startup and enumeration outside Electron.
// Arguments name the two packaged executables. Never traverse user folders.
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const installed = process.argv.includes('--installed');
const sections = process.argv.includes('--wide') ? 960 : 60;
const parallel = process.argv.includes('--parallel');
const largeEntries = 4106 + sections*100;
const win = process.platform === 'win32';
const before = installed ? path.resolve(path.dirname(process.env.CHEFO_EXE),
    win?'resources':'../Resources','app.asar.unpacked/lib/backend/native',win?'rg.exe':'rg') : path.resolve(process.argv[2]);
const after = installed ? before : path.resolve(process.argv[3]);
const sha = p => createHash('sha256').update(fs.readFileSync(p)).digest('hex');
assert.equal(sha(before), sha(after), 'Use identical ripgrep builds');
const report = { platform:process.platform, arch:process.arch, node:process.version, sha256:sha(before), largeEntries, trials:[] };
const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'chefo-rg-test-')));
const large = path.join(root,'Kitchen');
const small = path.join(root,'Few');
const round = n => +n.toFixed(3);
const prototype = installed ? require('../artifacts/walk.node') : process.argv[4] && require(path.resolve(process.argv[4]));
const argsFor = (globs,ignore) => ['--files','--hidden','--case-sensitive','--no-require-git','--no-config',
    ...globs.flatMap(g=>['--glob',g]), ...(ignore?[]:['--no-ignore'])];

async function compare(fileRoot,globs=['!.git'],ignore=true) {
    const rg = require('node:child_process').execFileSync(after,argsFor(globs,ignore),
        {cwd:fileRoot,windowsHide:true,encoding:'utf8',maxBuffer:8388608}).trimEnd().split(/\r?\n/);
    const data = await new prototype.Request().files(fileRoot,globs,ignore,parallel);
    const rows = data.trimEnd().split('\n');
    const first = rows.findIndex((item,i)=>rg[i]!==item);
    assert.deepEqual(rows.toSorted(),rg.toSorted());
    report.parity.push({count:rows.length,firstDifferentIndex:first});
}

async function fixtures() {
    report.parity = [];
    await compare(large);
    await compare(large,['*.txt','!**/section-1/**','!.git']);
    const cancel = new prototype.Request();
    const pending = cancel.files(large,['!.git'],true,parallel);
    cancel.cancel();
    assert.equal(await pending,null);
    const folder = path.join(root,'Ignore');
    for (const [name,text] of Object.entries({
        '.git/config':'','.hidden':'','.gitignore':'build/\n*.log\n!keep.log\n','.rgignore':'secret\n',
        '.ignore':'archive\n','sub/.gitignore':'*.js\n','sub/skip.js':'','sub/test.md':'',
        'build/index.ts':'','keep.log':'','skip.log':'','secret':'','archive':'','Crème.ts':'','📁/code.ts':''
    })) {
        const dest=path.join(folder,name);
        fs.mkdirSync(path.dirname(dest),{recursive:true});
        fs.writeFileSync(dest,text);
    }
    await compare(folder);
    await compare(folder,[],false);
    await compare(folder,['*.ts','*.js','!.git']);
    fs.writeFileSync(path.join(folder,'.gitignore'),'*.md\n');
    fs.renameSync(path.join(folder,'Crème.ts'),path.join(folder,'Crème.log'));
    await compare(folder);
    await compare(path.join(folder,'sub'));
}

async function measure(exe, layout, index) {
    const version = layout === 'version';
    const args = version ? ['--version'] : argsFor(['!.git'],true);
    const cwd = layout === 'large' ? large : small;
    const start = performance.now();
    const elapsed = () => round(performance.now()-start);
    if (!exe) {
        const cpu = process.cpuUsage();
        const data = await new prototype.Request().files(cwd,['!.git'],true,parallel);
        const totalMs = elapsed(),used=process.cpuUsage(cpu);
        assert.equal(data.split('\n').length-1, layout==='large'?largeEntries:1);
        report.trials.push({index,binary:'prototype',layout,totalMs,cpuMs:(used.user+used.system)/1000});
        return;
    }
    const child = spawn(exe,args,{ cwd,windowsHide:true,timeout:10000 });
    const spawnMs = elapsed();
    const chunks = [];
    let firstMs;
    child.stderr.resume();
    await new Promise((resolve,reject) => {
        child.on('error',reject);
        child.stdout.on('data',b => { firstMs ??= elapsed(); chunks.push(b); });
        child.on('close',code => code===0 ? resolve() : reject(Error('Exit '+code)));
    });
    const totalMs = elapsed();
    const output = Buffer.concat(chunks).toString().trim().split(/\r?\n/);
    if (version) {
        assert.match(output[0], /^ripgrep /);
        report.version = output[0];
    } else {
        assert.equal(output.length, layout==='large' ? largeEntries : 1);
        assert.equal(new Set(output).size, output.length);
    }
    report.trials.push({ index, binary:exe===before?'installed':'extracted', layout, spawnMs, firstMs, totalMs });
}

async function run() {
    fs.mkdirSync(small);
    fs.writeFileSync(path.join(small,'only.txt'),'');
    const archive = path.join(large,'Archive');
    fs.mkdirSync(archive,{recursive:true});
    for (let i=0;i<4096;i++) fs.writeFileSync(path.join(archive,'dish-'+i+'.txt'),'');
    for (const name of ['Saffron','Rosemary','Cumin','Thyme','Paprika','Oregano','Basil','Juniper','Fennel','Dill']) {
        fs.writeFileSync(path.join(large,name+'.txt'),'');
    }
    for (let i=0;i<sections;i++) {
        const dir = path.join(large,'Orders','section-'+i);
        fs.mkdirSync(dir,{recursive:true});
        for(let n=0;n<100;n++) fs.writeFileSync(path.join(dir,'order-'+n+'.txt'),'');
    }
    const binaries = installed ? [before] : [before,after];
    const controls = ['version','small','large'].flatMap(layout=>binaries.map(exe=>[exe,layout]));
    if(prototype) {
        await fixtures();
        console.log('File set parity',report.parity);
        controls.push([null,'small'],[null,'large']);
    }
    for (let i=0;i<(prototype&&!installed?32:30);i++) {
        for (const [exe,layout] of controls) await measure(exe,layout,i);
        controls.push(controls.shift());
    }
    fs.mkdirSync('artifacts',{recursive:true});
    if(parallel)report.workers=4;
    const suffix = (parallel?'-parallel':'')+(largeEntries===10106 ? '' : '-'+largeEntries);
    fs.writeFileSync('artifacts/'+(prototype?'traversal':'ripgrep')+'-latency'+suffix+'.json',JSON.stringify(report)+'\n');
    for (const binary of ['installed','extracted','prototype']) {
        for (const layout of ['version','small','large']) {
            const trials = report.trials.filter(t=>t.binary===binary && t.layout===layout);
            if(!trials.length)continue;
            const quantile = (key,q=.5)=>trials.map(t=>t[key]).sort((a,b)=>a-b)[Math.ceil(trials.length*q)-1];
            console.log(binary,layout,quantile('spawnMs')??'-',quantile('firstMs')??'-',quantile('totalMs'),quantile('totalMs',.95),quantile('totalMs',1));
        }
    }
}

run().finally(()=>fs.rmSync(root,{recursive:true,force:true,maxRetries:5,retryDelay:500})).catch(e=>{
    console.error(e);
    process.exitCode=1;
});
