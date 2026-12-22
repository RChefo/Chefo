// SPDX-License-Identifier: MIT
// Run against verified installs in the same VM. Never touch a real profile.
const {_electron,expect}=require('@playwright/test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const tree=require('./installed-tree.cjs');
const picker=require('./quick-open-render.cjs');
const {CHEFO_EXE:executablePath,SESSION_VERSION:version}=process.env;
const rounds=Number(process.env.INSTALLED_ROUNDS||3);
const baseline=process.argv.includes('--baseline');
const memory=process.argv.includes('--memory');
const latency=process.argv.includes('--latency');
const watch=process.argv.includes('--watch');
const root=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'chefo-installed-')));
const project=path.join(root,'Kitchen'),folder=path.join(project,'Archive');
const names=['Saffron','Rosemary','Cumin','Thyme','Paprika','Oregano','Basil','Juniper','Fennel','Dill'];
const report={version,platform:process.platform,arch:process.arch,samples:[]};
const output='artifacts/installed-'+version;
const persist=()=>fs.writeFileSync(output+'.json',JSON.stringify(report,null,2));
assert.ok(executablePath&&version&&rounds>0&&rounds<=10);
fs.mkdirSync('artifacts',{recursive:true});

async function directory() {
    const c=window.theia.container;
    const keys=[...c._bindingDictionary._map.keys()];
    const workspace=c.get(keys.find(key=>key?.prototype?.tryGetRoots));
    const files=c.get(keys.find(key=>key?.prototype?.resolveAll&&key.prototype.withProvider));
    const folder=workspace.tryGetRoots()[0].resource.resolve('Archive');
    const provider=await files.withProvider(folder);
    const times=[];
    for(let i=0;i<8;i++){
        const t=performance.now();
        const rows=await provider.readdir(folder);
        times.push(+(performance.now()-t).toFixed(3));
        if(rows.length!==4096||rows.some(([name,type])=>type!==1||!/^dish-\d+\.txt$/.test(name))
            ||new Set(rows.map(([name])=>name)).size!==4096)throw Error('Incomplete listing');
    }
    return times;
}

async function measure(mode,round) {
    let stage='launch',app;
    const watchdog=setTimeout(()=>{
        console.error('Installed editor stalled during',stage,mode,round);
        persist();
        app?.process().kill();
        process.exit(1);
    },180000);
    watchdog.unref();
    const profile=fs.mkdtempSync(path.join(root,'profile-')),config=path.join(profile,'config');
    fs.mkdirSync(config);
    fs.writeFileSync(path.join(config,'settings.json'),JSON.stringify({'updates.checkForUpdates':false,'files.autoSave':'off'}));
    const env={...process.env,APPDATA:profile,THEIA_CONFIG_DIR:config,CHEFO_TRACE_SERVICES:'1',
        CHEFO_INLINE_WATCHER:mode==='inline'?'1':'0'};
    if(mode==='portableTheme')env.CHEFO_DISABLE_NATIVE_THEME='1';
    if(mode==='wasm')env.CHEFO_DISABLE_NATIVE_SEARCH='1';
    if(mode==='originalDirectory')env.CHEFO_DISABLE_RUST_DIRECTORY='1';
    if(mode==='portableIO'){
        env.CHEFO_DISABLE_RUST_DIRECTORY='1';
        env.CHEFO_DISABLE_NATIVE_SEARCH='1';
    }
    if(mode==='fallback')for(const key of ['RUST_DIRECTORY','NATIVE_THEME','NATIVE_SEARCH','NATIVE_HISTORY','NATIVE_GIT']){
        env['CHEFO_DISABLE_'+key]='1';
    }
    const started=performance.now(),elapsed=()=>Math.round(performance.now()-started);
    app=await _electron.launch({executablePath,env,args:['--user-data-dir='+profile,'--electronUserData',profile,project],timeout:90000});
    const sample={mode,round,trace:[],errors:[]};
    const child=app.process();
    for(const stream of [child.stdout,child.stderr]){
        let tail='';
        stream?.on('data',chunk=>{
            const text=tail+chunk;
            for(const [,key] of text.matchAll(/chefo-native:(directory|theme|search|git|history)/g)){
                if(!sample.trace.includes(key))sample.trace.push(key);
            }
            tail=text.slice(-32);
        });
    }
    report.samples.push(sample);
    let page;
    try {
        stage='startup';
        sample.runtime=await app.evaluate(({app})=>[app.getVersion(),process.arch,process.versions.electron]);
        assert.deepEqual(sample.runtime.slice(0,2),[version,process.arch]);
        await expect.poll(()=>Boolean(page=app.windows().find(w=>w.url().includes('index.html'))),
            {timeout:90000,intervals:[40]}).toBe(true);
        page.on('pageerror',e=>sample.errors.push(e.name));
        await (await app.browserWindow(page)).evaluate((w,hidden)=>{
            w.webContents.setBackgroundThrottling(false);
            if(hidden)w.hide();
        },process.argv.includes('--background'));
        page.setDefaultTimeout(30000);
        await page.locator('.chef-home:visible').first().waitFor({timeout:60000});
        sample.welcomeMs=elapsed();
        await page.locator('.workspace-trust-dialog button.main').click({timeout:90000});
        await page.locator('.workspace-trust-dialog').waitFor({state:'hidden'});
        await page.locator('style.theia-icon-theme').first().waitFor({state:'attached'});
        sample.trustedMs=elapsed();
        async function checkpoint(field){
            const stats=await app.evaluate(({app})=>app.getAppMetrics().map(m=>({
                type:m.type,rssKiB:m.memory.workingSetSize,privateKiB:m.memory.privateBytes
            })));
            sample[field]={...tree(child.pid,true),stats,ms:elapsed()};
        }
        await page.waitForTimeout(5000);
        if(memory)await checkpoint('idle');
        else sample.idle=tree(child.pid);
        stage='directory';
        sample.directoryMs=await page.evaluate(directory);
        stage='Quick Open';
        sample.queriesMs=await picker(page,names,true);
        sample.rpc=await page.evaluate(()=>window.chefoTrace);
        assert.deepEqual(sample.rpc.map(r=>r.term),Array(5).fill(names).flat().map(n=>n.toLowerCase()));
        assert.ok(sample.rpc.every(row=>row.count===1));
        stage='Explorer';
        await page.keyboard.press('Escape');
        await page.locator('.theia-app-sides .codicon-files:visible').first().locator('..').click();
        const entry=name=>page.locator('#theia-left-content-panel .theia-TreeNodeContent').filter({has:page.getByText(name,{exact:true})}).last();
        await entry('Archive').waitFor();
        const changed=path.join(project,'a-recipe.txt'),renamed=path.join(project,'a-recipe.ts');
        const tick=elapsed();
        fs.writeFileSync(changed,'export const test = 42;');
        await entry('a-recipe.txt').waitFor();
        fs.renameSync(changed,renamed);
        await entry('a-recipe.ts').waitFor();
        await entry('a-recipe.txt').waitFor({state:'hidden'});
        fs.unlinkSync(renamed);
        await entry('a-recipe.ts').waitFor({state:'hidden'});
        sample.watchCycleMs=elapsed()-tick;
        if(watch){
            // Keep the original observation above. For the repeat, avoid the
            // locator's increasing backoff and check both names on every rename.
            const observed=async (operation,txt,ts)=>{
                const start=performance.now();
                operation();
                await expect.poll(async()=>Promise.all([
                    entry('a-recipe.txt').isVisible(),entry('a-recipe.ts').isVisible()
                ]),{intervals:[16],timeout:10000}).toEqual([txt,ts]);
                return +(performance.now()-start).toFixed(2);
            };
            sample.watch=[];
            for(let i=0;i<10;i++){
                const create=await observed(()=>fs.writeFileSync(changed,'export const test = 42;'),true,false);
                const rename=await observed(()=>fs.renameSync(changed,renamed),false,true);
                const remove=await observed(()=>fs.unlinkSync(renamed),false,false);
                sample.watch.push({create,rename,remove});
            }
        }
        if(memory){
            await checkpoint('active');
            await page.waitForTimeout(Math.max(0,sample.trustedMs+30000-elapsed()));
            await checkpoint('settled');
        }else sample.active=tree(child.pid);
        sample.elapsedMs=elapsed();
        assert.deepEqual(sample.errors,[]);
        stage='screenshot';
        if(round===0)await page.screenshot({path:output+'-'+mode+'.png'});
        console.log(mode,round,'welcome',sample.welcomeMs,'ms, max query',Math.max(...sample.queriesMs),'ms, traces',sample.trace);
        sample.completed=true;
    } catch(e) {
        console.error('Failure during',stage,mode,round,e.message);
        if(page)await page.screenshot({path:output+'-failure.png',timeout:10000}).catch(()=>{});
        throw e;
    } finally {
        persist();
        stage='shutdown';
        await require('./close-installed.cjs')(app,page);
        clearTimeout(watchdog);
    }
}

(async()=>{
    fs.mkdirSync(folder,{recursive:true});
    for(let i=0;i<4096;i++)fs.writeFileSync(path.join(folder,'dish-'+i+'.txt'),'');
    for(const name of names)fs.writeFileSync(path.join(project,name+'.txt'),'');
    for(let i=0;i<60;i++){
        const dir=path.join(project,'Orders','section-'+i);
        fs.mkdirSync(dir,{recursive:true});
        for(let n=0;n<100;n++)fs.writeFileSync(path.join(dir,'order-'+n+'.txt'),'');
    }
    // Latin square. Each path runs once in each position in a block.
    const modes=watch?['originalDirectory','default']:latency?['wasm','default']:memory?['fallback','default','portableTheme','portableIO']:baseline?['baseline']:['fallback','default','inline'];
    for(let i=0;i<(memory||latency||watch?8:rounds);i++){
        for(const mode of modes)await measure(mode,i);
        modes.push(modes.shift());
        if(memory&&i===3)modes.reverse();
    }
})().catch(e=>{console.error(e);process.exitCode=1;})
    .finally(()=>fs.rmSync(root,{recursive:true,force:true,maxRetries:5,retryDelay:500}))
    .then(()=>process.exit(process.exitCode||0));
