// SPDX-License-Identifier: MIT
// Each sample runs in a new Node process. No source text or paths in reports.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const native=path.resolve('vendor/native');
const theme=path.resolve('vendor/material-5.41.0');
const tasks={
    directory:['theia','dirent','native'],
    history:['worker','async','native'],
    revisions:['glob','node','native'],
    original:['glob','node','native'],
    purge:['portable','native'],
    git:['wasm','native'],
    search:['wasm','native'],
    theme:['node','native']
};
async function sample(task,mode,dir) {
    const use=()=>require(path.join(native,'chefo_services.node'));
    let action, rounds;
    if(task==='directory'){
        require('reflect-metadata');
        const {DiskFileSystemProvider}=require('@theia/filesystem/lib/node/disk-file-system-provider');
        const {FileUri}=require('@theia/core/lib/common/file-uri');
        const {listDirectory}=require('../applications/electron/directory.mjs');
        const provider=new DiskFileSystemProvider();
        provider.logger={error:assert.fail};
        const root=FileUri.create(dir);
        rounds=6;
        action=async()=>{
            const rows=mode==='theia'?await provider.readdir(root):mode==='native'?await listDirectory(provider,root,use()):
                (await fs.promises.readdir(dir,{withFileTypes:true})).map(d=>[d.name,d.isDirectory()?2:d.isFile()?1:0]);
            assert.equal(rows.length,4096);
            assert.equal(rows.reduce((n,r)=>n+r[1],0),4096);
        };
    }else if(task==='history'){
        const files=fs.readdirSync(dir).slice(0,2048).map(f=>path.join(dir,f));
        const history=require('../tools/native/history.cjs');
        const helper=path.join(native,'chefo-helper'+(process.platform==='win32'?'.exe':''));
        const cutoff=Date.now()+60000;
        rounds=6;
        action=async()=>{
            const list=await (mode==='native'?use().expired(files,cutoff):mode==='async'?history.scan(files,cutoff):history.native(files,cutoff,helper));
            assert.equal(list.length,2048);
        };
    }else if(task==='revisions'||task==='original'){
        const glob=require('../vendor/productivity/xyz.local-history/extension/node_modules/glob');
        const history=require('../tools/native/history.cjs');
        const pattern=path.join(dir,'menu_'+'[0-9]'.repeat(14)+'.ts');
        const options={cwd:dir.split(path.sep).join('/'),absolute:true};
        const match=name=>/^menu_[0-9]{14}\.ts$/.test(name);
        process.env.CHEFO_NATIVE_DIR=native;
        rounds=8;
        action=async()=>{
            if(task==='original'){
                const exists=mode==='native'?history.hasRevision(pattern,dir):mode==='glob'?
                    glob.sync(pattern,options).length>0:fs.readdirSync(dir).some(match);
                assert.equal(exists,true);
                return;
            }
            const files=await (mode==='native'?history.revisions(pattern,dir):mode==='glob'?
                require('node:util').promisify(glob)(pattern,options):fs.promises.readdir(dir)
                    .then(names=>names.filter(match).sort().map(name=>options.cwd+'/'+name)));
            assert.equal(files.length,128);
        };
    }else if(task==='purge'){
        const history=require('../tools/native/history.cjs');
        const lists=[];
        rounds=2;
        for(let i=0;i<=rounds;i++){
            const folder=path.join(dir,String(i));
            fs.mkdirSync(folder);
            lists.push(Array.from({length:512},(_,n)=>{
                const file=path.join(folder,n+'.txt');
                fs.writeFileSync(file,'saved');
                return file;
            }));
        }
        if(mode==='portable')process.env.CHEFO_DISABLE_NATIVE_PRUNE='1';
        action=async()=>{
            const files=lists.shift();
            await history.purge(files,Date.now()+60000,native);
            assert.deepEqual(fs.readdirSync(path.dirname(files[0])),[]);
        };
    }else if(task==='git'){
        const input=Buffer.from('?? src/hello-world/example-0000.ts\n'.repeat(50000));
        const count=require('../vendor/productivity/mhutchie.git-graph/extension/out/chefo-count.cjs');
        rounds=35;
        action=()=>assert.equal(mode==='native'?use().statusCount(input):count(input),50000);
    }else if(task==='search'){
        if(mode==='native')process.env.CHEFO_NATIVE_DIR=native;
        const {Readable}=require('node:stream');
        const {createFilter}=require('../applications/electron/quick-open.mjs');
        const {wasm}=require('../applications/electron/search-build.mjs');
        const filter=createFilter(fs.readFileSync(wasm).toString('base64'));
        const block=Buffer.from('some/module/src/hello-world/example-0000.ts\n'.repeat(1024)+'saffron/index.ts\n');
        const chunks=Array(64).fill(block);
        rounds=12;
        action=async()=>{
            let n=0;
            for await(const chunk of filter(Readable.from(chunks),['saffron']))n+=chunk.length;
            assert.equal(n,64*'saffron/index.ts\n'.length);
        };
    }else{
        rounds=2;
        let i=0;
        action=async()=>{
            const stage=path.join(dir,String(i++));
            fs.mkdirSync(stage);
            if(mode==='native')await use().copyTheme(theme,stage);
            else{
                const copies=[];
                for(const e of await fs.promises.readdir(theme,{recursive:true,withFileTypes:true})){
                    const file=path.join(e.parentPath,e.name),dest=path.join(stage,path.relative(theme,file));
                    if(e.isDirectory())await fs.promises.mkdir(dest,{recursive:true});
                    else if(e.isFile())copies.push([file,dest]);
                }
                await Promise.all(Array.from({length:6},async()=>{
                    for(let pair=copies.pop();pair;pair=copies.pop())await fs.promises.copyFile(...pair);
                }));
            }
            assert.ok(fs.existsSync(path.join(stage,'PKief.material-icon-theme/extension/dist/material-icons.json')));
        };
    }
    const first=performance.now();
    await action();
    const cold=performance.now()-first;
    const begin=performance.now(),cpu=process.cpuUsage();
    for(let i=0;i<rounds;i++)await action();
    const ms=(performance.now()-begin)/rounds;
    const spent=process.cpuUsage(cpu);
    return {cold,ms,cpuMs:(spent.user+spent.system)/1000/rounds,peakKiB:process.resourceUsage().maxRSS,rounds};
}
if(process.argv[2]){
    sample(...process.argv.slice(2)).then(r=>console.log(JSON.stringify(r)));
}else{
    delete process.env.CHEFO_NATIVE_DIR;
    const root=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'chefo-services-')));
    const output={platform:process.platform,arch:process.arch,node:process.version,samples:{}};
    try{
        const files=path.join(root,'entries');
        fs.mkdirSync(files);
        for(let i=0;i<4096;i++)fs.writeFileSync(path.join(files,'file-'+i+'.ts'),'');
        const revisions=path.join(root,'revisions');
        fs.mkdirSync(revisions);
        for(let i=0;i<4096;i++)fs.writeFileSync(path.join(revisions,(i%32?'other':'menu')+'_'+String(i).padStart(14,'0')+'.ts'),'');
        for(const [task,modes] of Object.entries(tasks)){
            if(process.env.SERVICE_ONLY&&!process.env.SERVICE_ONLY.split(',').includes(task))continue;
            const result=output.samples[task]={};
            for(let i=0;i<Number(process.env.SERVICE_ROUNDS||5);i++){
                for(const mode of [...modes.slice(i%modes.length),...modes.slice(0,i%modes.length)]){
                    const dir=['original','revisions'].includes(task)?revisions:
                        ['theme','purge'].includes(task)?fs.mkdtempSync(path.join(root,task+'-')):files;
                    (result[mode]??=[]).push(JSON.parse(execFileSync(process.execPath,[__filename,task,mode,dir],{encoding:'utf8'})));
                }
            }
            for(const [key,values] of Object.entries(result)){
                const med=field=>values.map(x=>x[field]).sort((a,b)=>a-b)[Math.floor(values.length/2)].toFixed(3);
                console.log(task,key,...['cold','ms','cpuMs','peakKiB'].map(med));
            }
            fs.writeFileSync('artifacts/services-'+process.platform+'-'+process.arch+'.json',JSON.stringify(output,null,2));
        }
    }finally{fs.rmSync(root,{recursive:true,force:true,maxRetries:5});}
}
