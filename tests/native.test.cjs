// SPDX-License-Identifier: MIT
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const history=require('../tools/native/history.cjs');
const helper=path.resolve('vendor/native/chefo-helper'+(process.platform==='win32'?'.exe':''));
const {wasm}=require('../applications/electron/search-build.mjs');
const {offsetFactory}=require('../applications/electron/search-offsets.mjs');
const count=require('../vendor/productivity/mhutchie.git-graph/extension/out/chefo-count.cjs');
function temporary(t){
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'chefo-test-'));
    t.after(()=>fs.rmSync(dir,{force:true,recursive:true,maxRetries:5}));
    return dir;
}
test('Git porcelain separators across WASM blocks and invalid UTF-8',()=>{
    for(const n of [0,8191,8192,65534,65535,65536,131071]){
        const buf=Buffer.concat([Buffer.alloc(n,0xff),Buffer.from('\r\n?? x\r?? a\n'.repeat(300))]);
        assert.equal(count(buf),buf.toString().split(/\r\n|\r|\n/g).length-1);
    }
});
test('byte indexes match UTF-16 columns even after reentry and reverse queries',()=>{
    const text='abc\u03b1\ud83e\udd63'.repeat(500);
    for(const encoded of [fs.readFileSync(wasm,'base64'),'invalid']){
        const start=offsetFactory(encoded);
        const cursor=start(text,1000);
        const row=Buffer.from(text);
        for(const i of [0,3,4,5,9,99,75,300,899,3011,4000]){
            assert.equal(cursor(i),row.subarray(0,i).toString().length);
        }
        start('z'.repeat(500),50)(300);
        assert.equal(cursor(4200),row.subarray(0,4200).toString().length);
    }
});
test('atomic snapshots preserve prior contents on timeout and clean temporary files',t=>{
    const root=temporary(t),src=path.join(root,'src'),dest=path.join(root,'dest');
    fs.writeFileSync(src,'first');
    assert.equal(history.copy(src,dest),true);
    fs.writeFileSync(src,'second');
    assert.throws(()=>history.copy(src,dest,{isTimedOut:()=>true}));
    assert.equal(fs.readFileSync(dest,'utf8'),'first');
    assert.deepEqual(fs.readdirSync(root).sort(),['dest','src']);
});
test('native cleanup sees only listed revisions and respects boundaries',async t=>{
    const root=temporary(t);
    const files=Array.from({length:513},(_,i)=>path.join(root,'\u03b1 '+i));
    for(const file of files) fs.writeFileSync(file,'x');
    const cutoff=Date.now()+60000;
    assert.deepEqual(await history.native(files,1,helper),[]);
    assert.deepEqual(new Set(await history.native(files,cutoff,helper)),new Set(await history.scan(files,cutoff)));
    process.env.CHEFO_NATIVE_DIR=path.dirname(helper);
    await history.purge(files.slice(1),cutoff);
    assert.equal(fs.readdirSync(root).length,1);
    assert.equal(fs.readFileSync(files[0],'utf8'),'x');
});
test('failed installation preserves the previous application',t=>{
    const {spawnSync}=require('node:child_process');
    const root=fs.realpathSync(temporary(t)),stage=path.join(root,'stage'),target=path.join(root,'Chefo.app');
    fs.mkdirSync(stage);
    const worker=path.join(stage,path.basename(helper));
    fs.copyFileSync(helper,worker);
    const cmd=op=>spawnSync(worker,[op,target,root,stage],{windowsHide:true,timeout:15000});
    for(const name of ['approved','prepared'])fs.writeFileSync(path.join(stage,name),'1');
    fs.mkdirSync(path.join(target,'resources'),{recursive:true});
    const exe=path.join(target,'Chefo.exe');
    fs.writeFileSync(exe,'previous');
    fs.writeFileSync(path.join(target,'resources','app.asar'),'original');
    if(process.platform==='win32'){
        assert.equal(cmd('backup').status,0);
        fs.writeFileSync(exe,'partial');
    } else {
        fs.mkdirSync(path.join(stage,'Chefo.app'));
    }
    assert.notEqual(cmd('install').status,0);
    assert.ok(fs.existsSync(path.join(root,'chefo-update-failed')));
    assert.equal(fs.readFileSync(exe,'utf8'),'previous');
});

test('Save All bounds cleanup concurrency, skips disabled retention and keeps the last save',async()=>{
    let peak=0, current=0;
    const calls=[];
    const next=()=>new Promise(resolve=>setImmediate(resolve));
    const options={historyPath:'Kitchen',daysLimit:1};
    const controller={async getHistoryFiles(pattern,settings){
        peak=Math.max(peak,++current);
        calls.push([pattern,settings.daysLimit]);
        await next();current--;
        return [];
    }};
    for(let i=0;i<80;i++)history.schedule(controller,{...options,daysLimit:i<64?1:0},String(i));
    await next();
    for(let n=2;n<=9;n++)history.schedule(controller,{...options,daysLimit:n},'0');
    for(let n=0;n<200;n++)await next();
    assert.equal(peak,2);
    assert.equal(calls.length,65);
    assert.deepEqual(calls.filter(([p])=>p==='0'),[['0',1],['0',9]]);
    assert.equal(calls.some(([,days])=>!days),false);
    assert.equal(current,0);
});
