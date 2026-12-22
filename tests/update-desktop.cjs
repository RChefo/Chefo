// SPDX-License-Identifier: MIT
// Launch an installed application. Only CI can approve a real install.
const {_electron,expect}=require('@playwright/test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {CHEFO_EXE:exe,FROM,TO}=process.env;
const checkOnly=process.argv.includes('--check-only');
if(!checkOnly)assert.equal(process.env.GITHUB_ACTIONS,'true');
const root=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'chefo-update-test-')));
const config=path.join(root,'config'),project=path.join(root,'Kitchen'),profile=path.join(root,'profile');
const plugins=path.join(root,'extensions'),fixture=path.join(plugins,'probe','extension');
for(const dir of [config,project,profile,fixture,'artifacts'])fs.mkdirSync(dir,{recursive:true});
const settings={'updates.channel':'preview','editor.fontSize':17,'files.autoSave':'off','security.workspace.trust.enabled':false};
fs.writeFileSync(path.join(config,'settings.json'),JSON.stringify(settings));
fs.writeFileSync(path.join(project,'Recipe.txt'),'untouched');
fs.copyFileSync('tests/language-fixture/probe/extension.vsixmanifest',path.join(plugins,'probe','extension.vsixmanifest'));
fs.copyFileSync('tests/language-fixture/probe/extension/package.json',path.join(fixture,'package.json'));
const reportFile=path.join(root,'startup.jsonl');
function activate(){
    const v=require('vscode');
    const fs=require('node:fs');
    const path=require('node:path');
    const report=()=>{
        const folders=v.workspace.workspaceFolders||[];
        const data={pid:process.pid,folders:folders.map(f=>f.uri.fsPath),size:v.workspace.getConfiguration('editor').get('fontSize'),
            channel:v.workspace.getConfiguration('updates').get('channel'),extension:v.extensions.getExtension('test.language-probe')?.id};
        fs.appendFileSync(process.env.CHEFO_STARTUP_LOG,JSON.stringify(data)+'\n');
    };
    report();
    v.workspace.onDidChangeWorkspaceFolders(report);
    v.workspace.onDidChangeConfiguration(report);
    const timer=setInterval(async()=>{
        const request=path.join(path.dirname(process.env.CHEFO_STARTUP_LOG),'config','edit');
        if(!fs.existsSync(request))return;
        fs.unlinkSync(request);
        const doc=await v.workspace.openTextDocument(path.join(v.workspace.workspaceFolders[0].uri.fsPath,'Recipe.txt'));
        const editor=await v.window.showTextDocument(doc);
        await editor.edit(e=>e.insert(new v.Position(0,0),'unsaved '));
        fs.writeFileSync(request+'-done',String(doc.isDirty));
        clearInterval(timer);
    },250);
}
fs.writeFileSync(path.join(fixture,'index.js'),'exports.activate='+activate.toString());
const events=[];
const observed={};
function evidence(){
    const stageFiles=stages().map(name=>{
        const dir=path.join(process.platform==='win32'?profile:path.resolve(exe,'../../../..'),name);
        return fs.existsSync(dir)?fs.readdirSync(dir):[];
    });
    fs.writeFileSync('artifacts/update-report.json',JSON.stringify({FROM,TO,observed,events,reports:reports(),stageFiles},null,2));
    console.log('Observed events',events,'staging',stageFiles,'recent starts',reports().slice(-2));
}
function reports(){
    if(!fs.existsSync(reportFile))return [];
    return fs.readFileSync(reportFile,'utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s));
}
// On hosted Windows, %TEMP% can use a short (8.3) name while Theia
// reports the expanded workspace path. Compare the filesystem identities.
function sameWorkspace(folder){
    if(!fs.existsSync(folder))return false;
    const identity=file=>fs.realpathSync.native(file);
    return path.relative(identity(folder),identity(project))==='';
}
console.log('Expected workspace',project);
const valid=r=>r.size===17&&r.channel==='preview'&&r.extension==='test.language-probe'&&r.folders.some(sameWorkspace);
const stages=()=>fs.readdirSync(process.platform==='win32'?profile:path.resolve(exe,'../../../..')).filter(s=>s.startsWith('.chefo-update-'));
const wait=async(fn,timeout=60000)=>expect.poll(fn,{timeout,intervals:[250,500,1000]}).toBeTruthy();
async function run(){
    const env={...process.env,THEIA_CONFIG_DIR:config,THEIA_PLUGINS:'local-dir:'+plugins,CHEFO_STARTUP_LOG:reportFile};
    if(checkOnly)env.APPDATA=root;
    const app=await _electron.launch({executablePath:exe,args:['--user-data-dir='+profile,'--electronUserData',profile,project],env,timeout:90000});
    let page,closed=false;
    // A detached installer can keep Playwright's transport open on Windows
    // after Electron has exited. Observe the actual baseline process.
    const baseline=app.process();
    baseline.once('exit',(code,signal)=>{
        closed=true;
        console.log('Baseline process exited',baseline.pid,code,signal);
    });
    const exited=()=>{
        if(closed||baseline.exitCode!==null||baseline.signalCode!==null)return true;
        try{process.kill(baseline.pid,0);return false;}
        catch(e){if(e.code==='ESRCH')return true;throw e;}
    };
    try{
        const version=await app.evaluate(({app})=>app.getVersion());
        observed.baseline=version;
        console.log('Installed version',version);
        assert.equal(version,FROM);
        await wait(()=>Boolean(page=app.windows().find(w=>w.url().includes('index.html'))));
        await (await app.browserWindow(page)).evaluate(w=>{
            w.webContents.setBackgroundThrottling(false);
            if(w.getBounds().width<960){w.unmaximize();w.setSize(1280,800);}
        });
        await page.exposeFunction('recordStep',value=>{if(!events.includes(value)){events.push(value);console.log(value);}});
        await page.evaluate(()=>{
            const seen=new Set();
            new MutationObserver(()=>{
                const s=document.body.innerText;
                for(const token of ['Update Now','Later','Downloading','Verifying the signed package','Preparing installation','Restarting Chefo','Check your network','update canceled','Save all files','Unable to start the update','Could not stage','Package verification failed','download was interrupted']){
                    if(s.includes(token)&&!seen.has(token)){seen.add(token);window.recordStep(token);}
                }
            }).observe(document.body,{childList:true,subtree:true,characterData:true});
        });
        await page.locator('.chef-home').first().waitFor({timeout:60000});
        const trust=page.locator('.workspace-trust-dialog button.main');
        if(await trust.isVisible())await trust.click();
        const check=()=>page.evaluate(async()=>{
            const c=window.theia.container;
            const key=[...c._bindingDictionary._map.keys()].find(k=>k?.prototype?.executeCommand&&k.prototype.getCommand);
            await c.get(key).executeCommand('electron-theia:check-for-updates');
        });
        await wait(()=>reports().some(valid));
        console.log('Profile and user extension active in workspace');
        const button=text=>page.getByText(text,{exact:true}).filter({visible:true}).first();
        const now=button('Update Now');
        const offer=async()=>{
            const toast=page.locator('.theia-notification-list-item:visible').filter({hasText:'Chefo '+TO+' is available'}).first();
            try{
                await toast.waitFor({timeout:100000});
            }catch(error){
                // Diagnostic only. Never supply a token, inject an offer or
                // substitute a manual update check for automatic discovery.
                const status=await app.evaluate(async({net})=>{
                    try{
                        const response=await net.fetch('https://api.github.com/repos/RChefo/Chefo/releases?per_page=100',{
                            credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(20000)
                        });
                        const result={http:response.status,remaining:response.headers.get('x-ratelimit-remaining')};
                        await response.body?.cancel();
                        return result;
                    }catch{return {http:'unavailable'};}
                }).catch(()=>({http:'no Electron connection'}));
                console.error('Public catalogue after missing offer',status);
                throw error;
            }
            const expand=toast.locator('.theia-notification-actions .expand:visible').first();
            if(await expand.isVisible()){
                await expand.click();
                observed.expanded=(observed.expanded||0)+1;
            }
            await now.waitFor({timeout:12000});
            await button('Later').waitFor({timeout:12000});
        };
        if(checkOnly && process.argv.includes('--offer-only')){
            await offer();
            await page.screenshot({path:'artifacts/update-expanded.png'});
            await button('Later').click();
            assert.deepEqual(stages(),[]);
            console.log('PASS real offer expanded, Later chosen, no download');
            return;
        }
        if(checkOnly){
            await check();
            await page.getByText(/Chefo is up to date|is available|Could not check for a verified/).first().waitFor({timeout:45000});
            console.log(await page.evaluate(()=>document.body.innerText.split('\n').filter(s=>/up to date|available|Could not check/.test(s))));
            await page.evaluate(()=>{
                const c=window.theia.container;
                const key=[...c._bindingDictionary._map.keys()].find(k=>k?.prototype?.canRestart&&k.prototype.notifyProgress);
                window.testUpdater=c.get(key);
                window.testUpdater.updateAvailable(true,{version:'UI test',notes:'Offline notification check'});
            });
            await page.getByText('Later',{exact:true}).filter({visible:true}).first().click({timeout:12000});
            await page.evaluate(()=>window.testUpdater.notifyProgress('Downloading UI test',12,true));
            await wait(()=>events.includes('Downloading'),15000);
            await page.evaluate(()=>window.testUpdater.reportCancelled());
            fs.writeFileSync(path.join(config,'edit'),'');
            await wait(()=>fs.existsSync(path.join(config,'edit-done')));
            assert.equal(await page.evaluate(()=>window.testUpdater.canRestart()),false);
            await page.keyboard.press(process.platform==='darwin'?'Meta+s':'Control+s');
            await wait(()=>fs.readFileSync(path.join(project,'Recipe.txt'),'utf8').startsWith('unsaved untouched'));
            await wait(()=>page.evaluate(()=>window.testUpdater.canRestart()));
            return;
        }
        await offer();
        await expect(page.locator('body')).toContainText('Chefo '+TO+' is available');
        await expect(page.locator('body')).toContainText(fs.readFileSync('artifacts/expected-notes.txt','utf8').trim().slice(0,50));
        await page.screenshot({path:'artifacts/update-prompt.png'});
        await button('Later').click();
        await page.waitForTimeout(1500);
        assert.deepEqual(stages(),[]);
        observed.deferred=true;
        fs.writeFileSync(path.join(config,'edit'),'');
        await wait(()=>fs.existsSync(path.join(config,'edit-done')));
        assert.equal(fs.readFileSync(path.join(config,'edit-done'),'utf8'),'true');
        await check();
        await offer();
        await now.click();
        await wait(()=>events.includes('Save all files'),15000);
        assert.deepEqual(stages(),[]);
        observed.dirtyVeto=true;
        await page.keyboard.press(process.platform==='darwin'?'Meta+s':'Control+s');
        await wait(()=>fs.readFileSync(path.join(project,'Recipe.txt'),'utf8').startsWith('unsaved untouched'));
        await check();
        await offer();
        await now.click();
        await wait(()=>events.includes('Downloading'),90000);
        await page.screenshot({path:'artifacts/update-download.png'});
        if(process.env.TEST_CANCEL==='true'){
            await button('Cancel').click();
            await wait(()=>events.includes('update canceled')&&!stages().length,60000);
            assert.equal(await app.evaluate(({app})=>app.getVersion()),FROM);
            assert.ok(fs.readFileSync(path.join(project,'Recipe.txt'),'utf8').startsWith('unsaved untouched'));
            await check();
            await offer();
            await now.click();
            await page.getByText(/Downloading/).first().waitFor({timeout:90000});
            observed.cancelAndRetry=true;
            console.log('PASS canceled live download, cleaned staging and retried');
        }
        console.log('Waiting for shutdown');
        await wait(()=>exited()||events.includes('Could not stage')||events.includes('Package verification failed')||events.includes('download was interrupted'),900000);
        closed=exited();
        assert.ok(closed);
        observed.baselineExited=true;
        console.log('Waiting for new extension host');
        const first=reports().find(valid).pid;
        await wait(()=>reports().some(r=>r.pid!==first&&valid(r)),900000);
        observed.installed=execFileSync(exe,['--version'],{encoding:'utf8',timeout:30000}).trim().split(/\r?\n/).at(-1);
        assert.equal(observed.installed,TO);
        assert.ok(!fs.existsSync(path.join(profile,'chefo-update-failed')));
        for(const name of ['Downloading','Verifying the signed package','Preparing installation'])assert.ok(events.includes(name),name);
        assert.equal(JSON.parse(fs.readFileSync(path.join(config,'settings.json')))['editor.fontSize'],17);
        assert.ok(fs.readFileSync(path.join(project,'Recipe.txt'),'utf8').startsWith('unsaved untouched'));
        observed.restored=true;
        if(process.env.TEST_CLEANUP==='true'){
            await wait(()=>stages().length===0,150000);
            observed.stagingRemoved=true;
            console.log('PASS completed staging cleanup');
        }
        console.log('PASS automatic offer, later, dirty veto, approval, download, verification, restart, version and restored state',FROM,TO);
    }finally{
        evidence();
        closed=exited();
        if(page&&!closed)await page.screenshot({path:'artifacts/update-final.png',timeout:10000}).catch(()=>{});
        if(!closed){
            const timer=setTimeout(()=>app.process().kill(),10000);
            try{await app.close().catch(()=>{});}finally{clearTimeout(timer);}
        }
    }
}
const watchdog=setTimeout(()=>{evidence();console.error('Upgrade deadline exceeded');process.exit(1);},25*60000);
run().then(()=>{clearTimeout(watchdog);process.exit(0);},e=>{console.error(e);process.exit(1);});
