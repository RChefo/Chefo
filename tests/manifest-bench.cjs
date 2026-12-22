// SPDX-License-Identifier: MIT
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const root=path.dirname(process.env.CHEFO_EXE);
const contents=path.resolve(root,process.platform==='darwin'?'../Resources/app':'resources/app');
const dirs=['plugins','productivity','language-tools'].flatMap(dir=>{
    const base=path.join(contents,dir);
    return fs.readdirSync(base,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>path.join(base,e.name));
});
const mode=process.argv[2];
const load=async file=>JSON.parse((await fs.promises.readFile(file,'utf8')).replace(/^\uFEFF/,''));
const exists=file=>fs.promises.access(file).then(()=>true,()=>false);
async function run(){
    if(mode==='native'||mode==='four'){
        const addon=require('../artifacts/manifest-prototype.node');
        const n=mode==='four'?4:1;
        const step=Math.ceil(dirs.length/n);
        const batches=await Promise.all(Array.from({length:n},(_,i)=>addon.manifests(dirs.slice(i*step,(i+1)*step))));
        return batches.flat().map(s=>JSON.parse(s.replace(/^\uFEFF/,'')));
    }
    return Promise.all(dirs.map(async dir=>{
        const manifest=path.join(dir,'extension/package.json');
        const marker=path.join(dir,'extension.vsixmanifest');
        if(mode==='theia'){
            const [src,npm,vsix]=await Promise.all([
                load(path.join(dir,'package.json')).catch(()=>null),
                load(path.join(dir,'package/package.json')).catch(()=>null),
                exists(marker).then(ok=>ok&&load(manifest))
            ]);
            return src||npm||vsix;
        }
        if(mode==='node'){
            const [src,npm,vsix,json]=await Promise.all([
                exists(path.join(dir,'package.json')),exists(path.join(dir,'package/package.json')),exists(marker),load(manifest)
            ]);
            return !src&&!npm&&vsix&&json;
        }
        return load(manifest);
    }));
}
if(mode){
    (async()=>{
        const times=[],cpu=process.cpuUsage();
        let data;
        for(let i=0;i<8;i++){
            const start=performance.now();
            data=await run();
            times.push(performance.now()-start);
        }
        const spent=process.cpuUsage(cpu);
        const result={cold:times.shift(),ms:times.reduce((a,b)=>a+b)/7,cpuMs:(spent.user+spent.system)/8000,peakKiB:process.resourceUsage().maxRSS};
        assert.ok(data.length>=120&&data.every(item=>item?.engines?.vscode));
        result.digest=require('node:crypto').createHash('sha256').update(JSON.stringify(data)).digest('hex');
        console.log(JSON.stringify(result));
    })();
}else{
    const modes=['theia','node','known','native','four'];
    const results={};
    let digest;
    for(let j=0;j<7;j++){
        for(const name of modes){
            const row=JSON.parse(execFileSync(process.execPath,[__filename,name],{encoding:'utf8'}));
            digest??=row.digest;
            assert.equal(row.digest,digest);
            delete row.digest;
            (results[name]??=[]).push(row);
        }
        modes.push(modes.shift());
    }
    for(const [name,rows] of Object.entries(results))console.log(name,...Object.keys(rows[0]).map(key=>rows.map(row=>row[key]).sort((a,b)=>a-b)[3].toFixed(2)));
    fs.writeFileSync('artifacts/manifests-'+process.platform+'-'+process.arch+'.json',JSON.stringify({count:dirs.length,results},null,2));
}
