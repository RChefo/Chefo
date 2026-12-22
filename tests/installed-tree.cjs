// SPDX-License-Identifier: MIT
// Sample the Playwright-owned process tree only. Do not retain command lines,
// process identifiers, paths or unrelated system processes in artifacts.
const {execFileSync}=require('node:child_process');

function macSeconds(value) {
    const [clock,days=0]=value.split('-').reverse();
    return Number(days)*86400+clock.split(':').reduce((sum,n)=>sum*60+Number(n),0);
}
// Only the names below are saved. Classify the harness-owned processes in memory.
function role(args) {
    for(const [name,pattern] of [
        ['renderer',/--type=renderer/],['gpu',/--type=gpu-process/],['utility',/--type=utility/],
        ['watcher',/--watchOptions/],['backend',/[\\/]backend[\\/]main\.js/],
        ['mainWindowHost',/--electronUserData/],
        ['spellChecker',/streetsidesoftware\.code-spell-checker/],
        ['typeInstaller',/typingsInstaller\.js/],['syntaxServer',/tsserver\.js.*--serverMode/],
        ['typeServer',/tsserver\.js/],['eslint',/eslintServer/],['python',/basedpyright/],
        ['java',/jdt\.ls|org.eclipse.equinox/],['html',/htmlServerMain/],
        ['css',/cssServerMain/],['json',/jsonServerMain/],['markdown',/markdown-language-features/],
        ['extensionHost',/plugin-host|ipc-bootstrap/]
    ])if(pattern.test(args))return name;
    return 'other';
}
module.exports=function tree(pid,details=false,attribution=false) {
    const windows=process.platform==='win32';
    const exec=(cmd,args)=>execFileSync(cmd,args,{windowsHide:true,encoding:'utf8',maxBuffer:8388608});
    const list=windows
        ? JSON.parse(exec('powershell.exe',['-NoProfile','-NonInteractive','-Command',
            'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,WorkingSetSize,KernelModeTime,UserModeTime,Name,PrivatePageCount | ConvertTo-Json -Compress']))
            .map(p=>[p.ProcessId,p.ParentProcessId,p.WorkingSetSize/1024,(Number(p.KernelModeTime)+Number(p.UserModeTime))/1e7,p.Name,Number(p.PrivatePageCount)/1024])
        : exec('ps',['-axo','pid=,ppid=,rss=,time=,comm=']).trim().split('\n').map(line=>{
            const [,id,parent,rss,cpu,name]=line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/);
            return [+id,+parent,+rss,macSeconds(cpu),name.split('/').pop()];
        });
    const owned=new Set([pid]);
    let n;
    do {
        n=owned.size;
        for(const [id,parent] of list)if(owned.has(parent))owned.add(id);
    } while(n!==owned.size);
    if(!list.some(([id])=>id===pid))throw Error('No live test process');
    const groups={};
    let rssKiB=0,cpuSeconds=0;
    for(const [id,,rss,cpu,name] of list){
        if(!owned.has(id))continue;
        if(!Number.isFinite(cpu)||!Number.isFinite(rss))throw Error('Missing process metric');
        const key=id===pid?'main':/chefo|electron/i.test(name)?'electron':/ruff|clangd|gopls|rust-analyzer/.test(name)?'language':'other';
        const group=groups[key]??={count:0,rssKiB:0,cpuSeconds:0};
        group.count++;
        group.rssKiB+=rss;
        group.cpuSeconds+=cpu;
        rssKiB+=rss;
        cpuSeconds+=cpu;
    }
    const metrics={processes:owned.size,rssKiB,cpuSeconds,groups};
    if(details){
        const children=list.filter(([id])=>owned.has(id));
        metrics.residentKiB=children.map(r=>r[2]).sort((a,b)=>b-a);
        if(windows)metrics.privateKiB=children.reduce((sum,row)=>sum+row[5],0);
        if(attribution){
            const ids=children.map(row=>row[0]);
            if(!ids.every(Number.isSafeInteger))throw Error('Unexpected process id');
            const labels=new Map([[pid,'main']]);
            if(windows){
                const filter=ids.map(id=>'ProcessId='+id).join(' OR ');
                const rows=JSON.parse(exec('powershell.exe',['-NoProfile','-NonInteractive','-Command',
                    "ConvertTo-Json -Compress -InputObject @(Get-CimInstance Win32_Process -Filter '"+filter+"' | Select-Object ProcessId,CommandLine)"]));
                for(const row of rows)if(row.ProcessId!==pid)labels.set(row.ProcessId,role(row.CommandLine));
            } else {
                for(const line of exec('ps',['-ww','-p',ids.join(','),'-o','pid=,command=']).split('\n')){
                    const m=line.match(/^\s*(\d+)\s+(.*)$/);
                    if(m&&+m[1]!==pid)labels.set(+m[1],role(m[2]));
                }
            }
            metrics.roles={};
            for(const [id,parent,rss,cpu,,bytes] of children){
                let key=labels.get(id)||'other';
                if(key==='other'&&labels.get(parent)==='backend')key='backendChild';
                const item=metrics.roles[key]??={count:0,rssKiB:0,cpuSeconds:0};
                item.count++;item.rssKiB+=rss;item.cpuSeconds+=cpu;
                if(windows)item.privateKiB=(item.privateKiB||0)+bytes;
            }
        }
    }
    return metrics;
};
