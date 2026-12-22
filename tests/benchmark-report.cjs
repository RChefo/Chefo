// SPDX-License-Identifier: MIT
// Render comparable results only. A missing workload stays missing.
const fs=require('node:fs'),path=require('node:path');
const out=process.argv[2]||'docs/benchmarks/1.5/native';
const sources=fs.readdirSync(out).filter(f=>f.endsWith('.json')).sort();
const median=a=>quantile(a,0.5);
function quantile(values,p){
    if(!values.length||!values.every(Number.isFinite))throw Error('Incomplete sample');
    return [...values].sort((a,b)=>a-b)[Math.ceil(p*values.length)-1];
}
const n=x=>Number(x.toFixed(3));
const change=(x,y)=>x?((y/x-1)*100).toFixed(1)+'%':'n/a';
const pair=(x,y)=>n(x)+' → '+n(y);
const rows=[
    '# Desktop service measurements',
    '',
    'Wall time and CPU time are in milliseconds. RSS is in MiB. The percentage is the change in elapsed time relative to the previous path. A negative value means the new path finished sooner. Each link opens the raw samples. See the [method and limits](../../../rust-services.md).',
    ''
];
for(const file of sources.filter(f=>f.startsWith('services-'))){
    const data=JSON.parse(fs.readFileSync(path.join(out,file)));
    const {samples}=data;
    rows.push('## ['+data.platform+' '+data.arch+']('+file+')','','Node '+data.node+'. Each cell shows the median across fresh processes. CPU covers the driver process. The standalone worker used by the old history scanner consumes additional CPU outside this number.','','| Service and control | First call | Warm call | Warm change | CPU per warm call | Peak RSS |','| --- | ---: | ---: | ---: | ---: | ---: |');
    for(const [task,variants] of Object.entries(samples)){
        for(const control of Object.keys(variants).filter(k=>k!=='native')){
            const read=(mode,key)=>median(variants[mode].map(r=>r[key]));
            const values=(key,scale=1)=>[control,'native'].map(mode=>read(mode,key)/scale);
            rows.push('| '+task+' · '+control+' to Rust | '+pair(...values('cold'))+' | '+pair(...values('ms'))+' | '+change(...values('ms'))+' | '+pair(...values('cpuMs'))+' | '+pair(...values('peakKiB',1024))+' |');
        }
    }
    rows.push('');
}
for(const file of sources.filter(f=>f.startsWith('paired-'))){
    const data=JSON.parse(fs.readFileSync(path.join(out,file)));
    const {before,after}=data;
    const modes=['baseline','fallback','default','inline'];
    const all=[...before.samples,...after.samples];
    if(before.arch!==after.arch||before.platform!==after.platform||
        before.samples.length!==3||after.samples.length!==9||
        ![before,after].every(d=>d.samples.every(r=>r.runtime[0]===d.version&&r.runtime[1]===d.arch&&
            (r.mode==='baseline')===(d===before))))throw Error('Incompatible comparison '+file);
    if(!all.every(r=>r.completed&&r.queriesMs.length===50&&r.directoryMs.length===8&&r.errors.length===0&&
        r.rpc.length===50&&r.rpc.every(q=>q.count===1)))throw Error('Incomplete comparison '+file);
    const byMode=modes.map(m=>all.filter(r=>r.mode===m));
    if(!byMode.every(s=>s.map(r=>r.round).sort().join(',')==='0,1,2'))throw Error('Need three launches per mode');
    rows.push('## [Installed '+after.platform+' '+after.arch+']('+file+')','',
        before.version+' to '+after.version+'. Three launches per mode. Each launch used eight provider reads and 50 searches. Tail values pool all the searches in the mode. Other figures are medians. The last column compares the candidate default with the previous release.','','| Metric | Previous | Fallback | Default | Inline watcher | Change |','| --- | ---: | ---: | ---: | ---: | ---: |');
    const row=(label,extract)=>{
        const values=byMode.map(extract);
        rows.push('| '+label+' | '+values.map(n).join(' | ')+' | '+change(values[0],values[2])+' |');
    };
    row('Welcome',a=>median(a.map(r=>r.welcomeMs)));
    row('Trust and theme ready',a=>median(a.map(r=>r.trustedMs)));
    row('First directory read',a=>median(a.map(r=>r.directoryMs[0])));
    row('Subsequent directory reads',a=>median(a.flatMap(r=>r.directoryMs.slice(1))));
    row('First visible match',a=>median(a.map(r=>r.queriesMs[0])));
    for(const [key,p] of [['median',.5],['p95',.95],['max',1]]){
        row('Visible match '+key,a=>quantile(a.flatMap(r=>r.queriesMs),p));
        row('Backend RPC '+key,a=>quantile(a.flatMap(r=>r.rpc.map(q=>q.rpcMs)),p));
    }
    row('Create, rename and delete',a=>median(a.map(r=>r.watchCycleMs)));
    for(const stage of ['idle','active']){
        row(stage+' processes',a=>median(a.map(r=>r[stage].processes)));
        row(stage+' RSS',a=>median(a.map(r=>r[stage].rssKiB/1024)));
        row(stage+' cumulative CPU',a=>median(a.map(r=>r[stage].cpuSeconds*1000)));
    }
    rows.push('');
}
for(const file of sources.filter(f=>f.startsWith('manifests-'))){
    const {count,results}=JSON.parse(fs.readFileSync(path.join(out,file)));
    rows.push('## [Extension discovery experiment · '+file.slice(10,-5)+']('+file+')','',
        count+' bundled manifests. Seven fresh processes per method, identical parsed content. The first call includes module loading. The next seven calls are averaged per process. CPU includes all eight calls. Numbers below are medians. The experiment runs separately from the application.','',
        '| Method | First call | Repeated call | Mean CPU per call | Peak RSS |','| --- | ---: | ---: | ---: | ---: |');
    for(const [mode,label] of Object.entries({theia:'Theia layout probes',node:'Node access probes',known:'Node known layout',native:'Rust single task',four:'Rust four tasks'})){
        const sample=results[mode];
        if(sample.length!==7)throw Error('Incomplete experiment '+file);
        const measures=['cold','ms','cpuMs','peakKiB'].map(k=>n(median(sample.map(r=>r[k]))/(k==='peakKiB'?1024:1)));
        rows.push('| '+label+' | '+measures.join(' | ')+' |');
    }
    rows.push('');
}
fs.writeFileSync(path.join(out,'README.md'),rows.join('\n'));
