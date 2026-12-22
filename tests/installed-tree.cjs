// SPDX-License-Identifier: MIT
// Sample the Playwright-owned process tree only. Do not retain command lines,
// process identifiers, paths or unrelated system processes in artifacts.
const {execFileSync}=require('node:child_process');

function macSeconds(value) {
    const [clock,days=0]=value.split('-').reverse();
    return Number(days)*86400+clock.split(':').reduce((sum,n)=>sum*60+Number(n),0);
}
module.exports=function tree(pid,details=false) {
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
    }
    return metrics;
};
