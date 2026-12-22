// SPDX-License-Identifier: MIT
// Isolate the Git Graph count operation after status returns. Leave child
// process setup, Git worktree traversal and the stderr/error path unchanged.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const [mode,count]=process.argv.slice(2);
if(mode){
    process.env.CHEFO_NATIVE_DIR=path.resolve(process.env.CHEFO_TEST_NATIVE_DIR || 'vendor/native');
    const addon=require(path.join(process.env.CHEFO_NATIVE_DIR,'chefo_services.node'));
    assert.equal(typeof addon.statusBlocks,'function');
    const changed=require('../tools/native/git-count.cjs');
    const record=' M packages/Example/src/menus/components/RecipeListItem.tsx\r\n';
    const block=Buffer.from(record.repeat(1024));
    const parts=Array.from({length:Number(count)},()=>Buffer.from(block));
    const run=()=>changed(mode==='blocks'?parts:Buffer.concat(parts));
    const measure=()=>{
        const start=performance.now();
        const result=run();
        const ms=performance.now()-start;
        assert.equal(result,1024*Number(count));
        return ms;
    };
    const before=process.memoryUsage();
    const first=measure();
    const after=process.memoryUsage();
    const cpu=process.cpuUsage();
    const times=Array.from({length:20},measure);
    const used=process.cpuUsage(cpu);
    console.log(JSON.stringify({mode,count:+count,bytes:block.length*count,first,
        warm:times.reduce((a,b)=>a+b)/times.length,cpuMs:(used.user+used.system)/20000,
        buffers:after.arrayBuffers-before.arrayBuffers,peakKiB:process.resourceUsage().maxRSS}));
} else {
    const rows=[];
    for(const blocks of [16,256]){
        const order=['concat','blocks'];
        for(let i=0;i<6;i++){
            for(const variant of order){
                rows.push(JSON.parse(execFileSync(process.execPath,[__filename,variant,String(blocks)],{encoding:'utf8'})));
            }
            order.reverse();
        }
    }
    fs.mkdirSync('artifacts',{recursive:true});
    const platform=process.platform+'-'+process.arch;
    fs.writeFileSync('artifacts/git-blocks-'+platform+'.json',JSON.stringify({platform,node:process.version,rows})+'\n');
    for(const size of [16,256]) for(const variant of ['concat','blocks']){
        const series=rows.filter(r=>r.mode===variant&&r.count===size);
        const median=k=>{const a=series.map(r=>r[k]).sort((a,b)=>a-b);return +((a[2]+a[3])/2).toFixed(3);};
        console.log(size*1024,variant,...['first','warm','cpuMs','buffers','peakKiB'].map(median));
    }
}
