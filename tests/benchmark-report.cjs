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
for(const file of sources.filter(f=>f.startsWith('desktop8-'))){
    const data=JSON.parse(fs.readFileSync(path.join(out,file)));
    const {before,after}=data;
    if(before.length!==after.length||!after.length)throw Error('Unpaired release controls');
    rows.push('## [Installed beta 8 · '+file.slice(9,-5)+']('+file+')','',
        'Four files, '+after.length+' launch pairs of the same installer with the Rust Quick Open filter disabled and enabled. Startup metrics precede the first query. They describe normal run variation. Memory and CPU cover only Electron-reported processes. Medians unless specified.','',
        '| Metric | Filter off | Default | Change |','| --- | ---: | ---: | ---: |');
    for(const [key,title,scale=1,p=.5] of [['welcomeMs','Welcome'],['workingSetKiB','Working set',1/1024],['cpuSeconds','Startup CPU',1000],
        ['firstQueryMs','First search'],['firstQueryMs','Slowest first search',1,1]]){
        const [x,y]=[before,after].map(samples=>quantile(samples.map(r=>r[key]),p)*scale);
        rows.push('| '+title+' | '+pair(x,y).replace(' → ',' | ')+' | '+change(x,y)+' |');
    }
    rows.push('');
}
for(const file of sources.filter(f=>f.startsWith('paired-')||f.startsWith('extracted-'))){
    const data=JSON.parse(fs.readFileSync(path.join(out,file)));
    const {before,after}=data;
    const local=file.startsWith('extracted-');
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
    for(const sample of all){
        const native=['default','inline'].includes(sample.mode);
        if(['directory','theme','search'].some(service=>sample.trace.includes(service)!==native)){
            throw Error('Unexpected service activation '+file+' '+sample.mode);
        }
    }
    rows.push('## ['+(local?'Installed to extracted payload · ':'Installed ')+after.platform+' '+after.arch+']('+file+')','',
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
    if(local){
        rows.push('','Local PC. The baseline was the installed copy. The candidate was extracted from an authenticated installer and used a separate profile with the window hidden. Both builds used the same driver and background flags. No installer ran in this comparison.','');
        continue;
    }
    const {host}=data;
    rows.push('','[Installed comparison](https://github.com/RChefo/Chefo/actions/runs/'+data.run+'). The following adapter checks ran in the installed candidate extension host. Times are medians over nine calls, including the first. The default ran before the fallback.','','| Operation | Fallback | Default | Change |','| --- | ---: | ---: | ---: |');
    for(const [label,key] of [['Count 50,000 Git records','git'],['Scan 1,024 snapshots','scan']]){
        const [x,y]=['fallback','default'].map(mode=>median(host[mode][key]));
        rows.push('| '+label+' | '+n(x)+' | '+n(y)+' | '+change(x,y)+' |');
    }
    rows.push('','Removing the 1,024 expired files took '+n(host.purgeMs)+' ms in one run. A directory and unrelated file survived.',
        '','### Mixed editor session · '+after.platform+' '+after.arch,'',
        'One timed session per release in a small workspace. The driver opened files, visited settings, saved text, and waited up to five seconds between iterations. Open latency ends when the requested editor is visible. It excludes the deliberate wait. CPU is cumulative for surviving processes.','','| Metric | Previous | Default | Change |','| --- | ---: | ---: | ---: |');
    function session(label,fn,compare=true){
        const [x,y]=[before,after].map(d=>fn(d.session));
        rows.push('| '+label+' | '+n(x)+' | '+n(y)+' | '+(compare?change(x,y):'')+' |');
    }
    session('Opens',d=>d.opens.length,false);
    session('Saves',d=>d.saves,false);
    session('Open median',d=>median(d.opens));
    session('Open p95',d=>quantile(d.opens,.95));
    session('Final RSS',d=>d.metrics.at(-1).tree.rssKiB/1024);
    session('Highest sampled RSS',d=>Math.max(...d.metrics.map(m=>m.tree.rssKiB/1024)));
    session('Final cumulative CPU',d=>d.metrics.at(-1).tree.cpuSeconds*1000);
    rows.push('');
}
for(const file of sources.filter(f=>f.startsWith('traversal-'))){
    const {trials,parity,version,node,platform,arch,largeEntries=10106,workers=1}=JSON.parse(fs.readFileSync(path.join(out,file)));
    const local=file.includes('-local-'), count=local?32:30;
    if(trials.length!==(local?8:5)*count||parity.length!==7||parity[0].count!==largeEntries)throw Error('Incomplete traversal test');
    rows.push('## [File enumeration experiment · '+platform+' '+arch+(local?' · local':' · hosted')+' · '+largeEntries+' files · '+workers+' worker'+(workers>1?'s':'')+']('+file+')','',
        version+', Node '+node+'. '+count+' samples per row, rotating order. All seven file sets matched. The first difference in ordering occurred at index '+parity[0].firstDifferentIndex+' in the large tree (−1 means identical). The process columns measure synchronous spawn and time to first output. The in-process prototype delivers one bounded batch. Neither path includes UI or fuzzy ranking.','',
        '| Path | Workload | Spawn | First output | Total median | Total p95 | Total maximum |','| --- | --- | ---: | ---: | ---: | ---: | ---: |');
    for(const binary of local?['installed','extracted','prototype']:['installed','prototype']){
        for(const layout of binary==='prototype'?['small','large']:['version','small','large']){
            const g=trials.filter(t=>t.binary===binary&&t.layout===layout);
            if(g.length!==count||g.some((t,i)=>t.index!==i))throw Error('Incomplete traversal group');
            const value=(key,p=.5)=>n(quantile(g.map(t=>t[key]),p));
            const timing=binary==='prototype'?['—','—']:[value('spawnMs'),value('firstMs')];
            rows.push('| '+[binary,layout,...timing,value('totalMs'),value('totalMs',.95),value('totalMs',1)].join(' | ')+' |');
        }
    }
    rows.push('');
}
for(const file of sources.filter(f=>f.startsWith('watch-'))){
    const {samples,platform,arch,version}=JSON.parse(fs.readFileSync(path.join(out,file)));
    const groups=['originalDirectory','default'].map(mode=>samples.filter(r=>r.mode===mode));
    if(samples.length!==16||groups.some(g=>g.map(r=>r.round).join()!=='0,1,2,3,4,5,6,7'))throw Error('Missing refresh pair');
    for(const s of samples){
        if(!s.completed||s.errors.length||s.watch.length!==10||s.rpc.length!==50||s.queriesMs.length!==50||
            s.directoryMs.length!==8||s.runtime[0]!==version||s.runtime[1]!==arch||
            !s.trace.includes('theme')||!s.trace.includes('search')||
            s.trace.includes('directory')!==(s.mode==='default'))throw Error('Invalid Explorer repeat');
    }
    const label=file.includes('extracted')?'extracted, background':'installed';
    rows.push('## [Explorer repeat · '+platform+' '+arch+' · '+label+']('+file+')','',
        version+'. Eight pairs in alternating order. Only the directory reader changes. The first cycle retains the original driver backoff. The next ten cycles per launch check both names at 16 ms intervals plus driver overhead, giving 80 cycles per variant. Times in ms unless specified.','',
        '| Metric | Previous reader | Rust reader | Change |','| --- | ---: | ---: | ---: |');
    const row=(name,fn,p=.5)=>{
        const values=groups.map(g=>quantile(g.flatMap(fn),p));
        rows.push('| '+name+' | '+values.map(n).join(' | ')+' | '+change(...values)+' |');
    };
    row('First cycle median',s=>s.watchCycleMs);
    for(const op of ['create','rename','remove','cycle']){
        const metric=s=>s.watch.map(r=>op==='cycle'?r.create+r.rename+r.remove:r[op]);
        row(op+' median',metric);
        row(op+' p95',metric,.95);
    }
    row('Subsequent directory reads',s=>s.directoryMs.slice(1));
    row('Active RSS (MiB)',s=>s.active.rssKiB/1024);
    row('Active CPU',s=>s.active.cpuSeconds*1000);
    rows.push('');
}
for(const file of sources.filter(f=>f.startsWith('latency-'))){
    const {samples,platform,arch,version}=JSON.parse(fs.readFileSync(path.join(out,file)));
    const groups=['wasm','default'].map(mode=>samples.filter(r=>r.mode===mode));
    if(samples.length!==16||groups.some(g=>g.map(r=>r.round).join()!=='0,1,2,3,4,5,6,7'))throw Error('Missing pair');
    for(const s of samples){
        if(!s.completed||s.errors.length||s.rpc.length!==50||s.queriesMs.length!==50||
            s.directoryMs.length!==8||s.runtime[0]!==version||s.runtime[1]!==arch||
            !s.trace.includes('theme')||!s.trace.includes('directory')||
            s.trace.includes('search')!==(s.mode==='default'))throw Error('Invalid search repeat');
    }
    rows.push('## [Search repeat · '+platform+' '+arch+']('+file+')','',
        version+'. Eight pairs in alternating order. All other native paths enabled. Latency distributions pool 400 queries per mode. The last two rows are counts.','',
        '| Metric | WebAssembly | Native | Change |','| --- | ---: | ---: | ---: |');
    const row=(name,fn)=>{
        const values=groups.map(fn);
        rows.push('| '+name+' | '+values.map(n).join(' | ')+' | '+change(...values)+' |');
    };
    for(const [label,p] of [['median',.5],['p95',.95],['p99',.99],['max',1]]){
        row('Visible '+label,g=>quantile(g.flatMap(s=>s.queriesMs),p));
        row('Backend RPC '+label,g=>quantile(g.flatMap(s=>s.rpc.map(q=>q.rpcMs)),p));
    }
    row('Active RSS',g=>median(g.map(s=>s.active.rssKiB/1024)));
    row('Active CPU',g=>median(g.map(s=>s.active.cpuSeconds*1000)));
    row('Launches with more active than idle processes',g=>g.filter(s=>s.active.processes>s.idle.processes).length);
    row('Queries above 100 ms',g=>g.flatMap(s=>s.queriesMs).filter(v=>v>100).length);
    rows.push('');
}
for(const file of sources.filter(f=>f.startsWith('memory-'))){
    const {samples,platform,arch,version}=JSON.parse(fs.readFileSync(path.join(out,file)));
    const paths=['fallback','portableTheme','portableIO','default'];
    const groups=paths.map(mode=>samples.filter(r=>r.mode===mode));
    if(samples.length!==32||groups.some(g=>g.map(r=>r.round).join()!=='0,1,2,3,4,5,6,7'))throw Error('Missing trial');
    for(const s of samples){
        if(!s.completed||s.errors.length||s.rpc.length!==50||s.queriesMs.length!==50||
            s.directoryMs.length!==8||s.runtime[0]!==version||s.runtime[1]!==arch)throw Error('Incomplete repeat');
        for(const k of ['theme','directory','search']){
            const enabled=s.mode==='default'||(s.mode===(k==='theme'?'portableIO':'portableTheme'));
            if(s.trace.includes(k)!==enabled)throw Error('Wrong control for '+k);
        }
    }
    rows.push('## [Memory repeat · '+platform+' '+arch+']('+file+')','',version+'. The four paths each ran eight times, twice per position. The first block rotates the order and the second rotates in reverse order. Each launch uses a new profile. CPU is cumulative, in ms. Settled means approximately 30 seconds after trust and theme readiness. Private memory uses the Windows process private page count converted from bytes. Medians unless specified.','',
        '| Metric | Fallback | Native directory and search | Native theme | Default | Default vs fallback |','| --- | ---: | ---: | ---: | ---: | ---: |');
    const row=(name,fn,p=.5)=>{
        const values=groups.map(g=>quantile(g.flatMap(fn),p));
        rows.push('| '+name+' | '+values.map(n).join(' | ')+' | '+change(values[0],values[3])+' |');
    };
    row('Welcome',r=>r.welcomeMs);
    row('Trust and theme ready',r=>r.trustedMs);
    row('Subsequent directory reads',r=>r.directoryMs.slice(1));
    row('Visible match median',r=>r.queriesMs);
    row('Visible match p95',r=>r.queriesMs,.95);
    for(const stage of ['idle','active','settled']){
        row(stage+' RSS',r=>r[stage].rssKiB/1024);
        row(stage+' RSS p95',r=>r[stage].rssKiB/1024,.95);
        if(platform==='win32')row(stage+' private memory',r=>r[stage].privateKiB/1024);
        row(stage+' CPU',r=>r[stage].cpuSeconds*1000);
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
for(const file of sources.filter(f=>f.startsWith('lint-'))){
    const {samples,platform,arch,node}=JSON.parse(fs.readFileSync(path.join(out,file)));
    rows.push('## [ESLint configuration lookup experiment · '+platform+' '+arch+']('+file+')','',
        'Node '+node+'. Five fresh processes per path. The first check includes native module loading when applicable. Repeated time averages the following 30 checks. CPU averages all 31 calls. The table reports medians across processes. All cases delegate linting to the project. Neither experiment ships.','',
        '| Project and path | First call | Repeated call | Mean CPU per call | Peak RSS |','| --- | ---: | ---: | ---: | ---: |');
    for(const [task,cases] of Object.entries(samples)){
        for(const [key,label] of [['node','Node'],['native','Rust prefilter'],['direct','Rust matcher']]){
            const sample=cases[key];
            if(sample.length!==5)throw Error('Incomplete experiment '+file);
            const measures=['first','ms','cpu','rss'].map(k=>n(median(sample.map(r=>r[k]))));
            rows.push('| '+task+' · '+label+' | '+measures.join(' | ')+' |');
        }
    }
    rows.push('');
}
fs.writeFileSync(path.join(out,'README.md'),rows.join('\n'));
