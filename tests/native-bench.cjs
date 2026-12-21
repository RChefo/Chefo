// SPDX-License-Identifier: MIT
const fs=require('node:fs'), path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {offsetFactory}=require('../applications/electron/search-offsets.mjs');
const {wasm}=require('../applications/electron/search-build.mjs');
const count=require('../vendor/productivity/mhutchie.git-graph/extension/out/chefo-count.cjs');
const history=require('../tools/native/history.cjs');
const helper=path.resolve('vendor/native/chefo-helper'+(process.platform==='win32'?'.exe':''));
const data=Buffer.from('?? src/hello-world/example-0000.ts\n'.repeat(50000));
const line='αé🥣🌎abcdef'.repeat(1024);
const offsets=Array.from({length:1024},(_,i)=>i*18);
const median = xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
async function sample(task,mode,root) {
    const files=Array.from({length:2048},(_,i)=>path.join(root,String(i)));
    const get=offsetFactory(fs.readFileSync(wasm).toString('base64'));
    if(mode==='js')process.env.CHEFO_DISABLE_RUST_OFFSETS='1';
    const limit=Date.now()+60000;
    const one=async()=>{
        if(task==='git'){
            if(mode==='baseline')return data.toString().split(/\r\n|\r|\n/g).length-1;
            if(mode==='js'){
                let n=0;
                for(let i=0;i<data.length;i++) if(data[i]===13||(data[i]===10 && data[i-1]!==13))n++;
                return n;
            }
            return count(data);
        }
        if(task==='offsets'){
            const bytes=mode==='baseline' && Buffer.from(line);
            const at=bytes?i=>bytes.subarray(0,i).toString().length:get(line,offsets.length);
            let value=0;
            for(const end of offsets)value+=at(end);
            return value;
        }
        if(mode==='baseline')return files.filter(x=>fs.statSync(x).birthtimeMs<limit).length;
        return (mode==='js'?await history.scan(files,limit):await history.native(files,limit,helper)).length;
    };
    const start=performance.now(), check=await one(), first=performance.now()-start;
    assert.equal(check,task==='git'?50000:task==='history'?files.length:1023*1024/2*12);
    const loops=task==='git'?25:task==='history'?6:4;
    const cpu=process.cpuUsage(),begin=performance.now();
    for(let i=0;i<loops;i++)assert.equal(await one(),check);
    const total=performance.now()-begin;
    const usage=process.cpuUsage(cpu);
    return {first,loops,ms:total/loops,parentCpu:(usage.user+usage.system)/1000,peakKiB:process.resourceUsage().maxRSS};
}
if(process.argv[2]){
    sample(...process.argv.slice(2)).then(r=>console.log(JSON.stringify(r)));
}else{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),'chefo-revisions-'));
    try{
        for(let i=0;i<2048;i++)fs.writeFileSync(path.join(root,String(i)),'x');
        const report={};
        for(const task of ['offsets','git','history']){
            const rows=report[task]={baseline:[],js:[],rust:[]};
            for(let i=0;i<5;i++){
                const modes=Object.keys(rows);
                for(const mode of modes.slice(i%3).concat(modes.slice(0,i%3))){
                    rows[mode].push(JSON.parse(execFileSync(process.execPath,[__filename,task,mode,root])));
                }
            }
            for(const [mode,samples] of Object.entries(rows)){
                console.log(task,mode,JSON.stringify(Object.fromEntries(Object.keys(samples[0]).map(k=>[k,+median(samples.map(s=>s[k])).toFixed(3)]))));
            }
        }
        fs.writeFileSync('artifacts/native-'+process.platform+'-'+process.arch+'.json',JSON.stringify(report,null,2));
    }finally{fs.rmSync(root,{recursive:true,force:true});}
}
