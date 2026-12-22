// SPDX-License-Identifier: MIT
// Exercise only an installed app and disposable files. No accounts or cloud calls.
const { _electron, expect }=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const exe=process.env.CHEFO_EXE;
const profileMemory=process.argv.includes('--allocations');
const minutes=Number(process.env.SESSION_MINUTES||10);
const mac=process.platform==='darwin', mod=mac?'Meta':'Control';
assert.ok(exe && fs.existsSync(exe) && minutes>0 && minutes<=120);
const root=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'chefo-soak-')));
const config=path.join(root,'config'),project=path.join(root,'Diner'),profile=path.join(root,'profile');
for(const dir of ['artifacts',config,project,profile])fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(config,'settings.json'),JSON.stringify({'updates.checkForUpdates':false,
    'files.autoSave':'off','editor.fontSize':16,'workbench.editor.enablePreview':false}));
const files=['Pasta.ts','Recipe.json','Menu.html','Stock.py','Daily.md','Soup.css','Plates.js','Queue.txt'];
const contents=['export const price: number = 12;','{"price": 12}','<h1>Menu</h1>','price = 12','# Menu','h1 { color: red; }','const price = 12;','Chefo'];
for(const [i,name] of files.entries())fs.writeFileSync(path.join(project,name),contents[i]+'\n');
const report={platform:process.platform,arch:process.arch,minutes,metrics:[],events:[],pageErrors:[],externalHosts:[]};
const persist=()=>fs.writeFileSync('artifacts/installed-session.json',JSON.stringify(report,null,2));
const start=performance.now(),elapsed=()=>Math.round(performance.now()-start);
async function run(){
    const switches=process.argv.includes('--compact')?['--js-flags=--optimize-for-size']:[];
    const app=await _electron.launch({executablePath:exe,args:[...switches,'--user-data-dir='+profile,'--electronUserData',profile,project],
        env:{...process.env,APPDATA:profile,THEIA_CONFIG_DIR:config},timeout:90000});
    // Always drain Electron pipes. A verbose language server can otherwise
    // fill the parent's pipe and stall unrelated backend operations.
    for(const stream of [app.process().stdout,app.process().stderr])stream?.resume();
    let page;
    try {
        report.version=await app.evaluate(({app})=>app.getVersion());
        if(process.env.SESSION_VERSION)assert.equal(report.version,process.env.SESSION_VERSION);
        await expect.poll(()=>Boolean(page=app.windows().find(w=>w.url().includes('index.html'))),{timeout:60000}).toBe(true);
        page.on('pageerror',e=>report.pageErrors.push(e.name));
        page.on('request',req=>{
            const url=new URL(req.url());
            if(['http:','https:','ws:','wss:'].includes(url.protocol)&&!url.hostname.endsWith('.localhost')&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname)
                && !report.externalHosts.includes(url.hostname))report.externalHosts.push(url.hostname);
        });
        await (await app.browserWindow(page)).evaluate((w,hidden)=>{
            w.webContents.setBackgroundThrottling(false);
            if(hidden)w.hide();
        },process.argv.includes('--background'));
        page.setDefaultTimeout(30000);
        await page.locator('.chef-home:visible').first().waitFor();
        report.welcomeMs=elapsed();
        await page.locator('.workspace-trust-dialog button.main').click({timeout:90000});
        await page.locator('.workspace-trust-dialog').waitFor({state:'hidden'});
        await page.waitForTimeout(3000);
        report.nativeMenus=await app.evaluate(({Menu})=>{
            const walk=menu=>(menu?.items||[]).filter(i=>i.visible&&i.type!=='separator').map(i=>({
                label:i.label,shortcut:i.accelerator||undefined,items:i.submenu?walk(i.submenu):undefined}));
            return walk(Menu.getApplicationMenu());
        });
        const session=profileMemory?await page.context().newCDPSession(page):undefined;
        const sample=async()=>{
            const stats=await app.evaluate(({app})=>{
                const items=app.getAppMetrics();
                return {processes:items.length,workingSetKiB:items.reduce((n,i)=>n+i.memory.workingSetSize,0),
                    cpuSeconds:items.every(i=>typeof i.cpu.cumulativeCPUUsage==='number')?items.reduce((n,i)=>n+i.cpu.cumulativeCPUUsage,0):null};
            });
            const ui=await page.evaluate(()=>({elements:document.getElementsByTagName('*').length,
                models:window.monaco?.editor.getModels().length,heap:performance.memory?.usedJSHeapSize}));
            const allocation=profileMemory?{
                renderer:await session.send('Runtime.getHeapUsage'),
                dom:await session.send('Memory.getDOMCounters'),
                main:await app.evaluate(()=>process.memoryUsage()),
                theme:await page.evaluate(()=>Array.from(document.querySelectorAll('style.theia-icon-theme'),s=>s.textContent.length))
            }:undefined;
            report.metrics.push({elapsedMs:elapsed(),...stats,...ui,allocation,
                tree:require('./installed-tree.cjs')(app.process().pid,profileMemory,profileMemory)});persist();
        };
        await sample();
        const end=performance.now()+minutes*60000;
        let i=0;
        do {
            const name=files[i%files.length];
            const t=elapsed();
            await page.keyboard.press(mod+'+p');
            const picker=page.locator('.quick-input-widget:visible').first();
            await picker.locator('input').first().fill(name);
            // A history item may still have focus while the fresh results arrive.
            await picker.locator('.monaco-list-row').filter({hasText:name}).first().click();
            await page.locator('.monaco-editor[data-uri*="'+name+'"]:visible').first().waitFor();
            report.events.push({file:name,openMs:elapsed()-t});
            await page.mouse.move(750,510);
            await picker.waitFor({state:'hidden'});
            await page.waitForTimeout(650);
            await page.locator('.monaco-editor[data-uri*="'+name+'"]:visible .view-lines').first().click({position:{x:240,y:8}});
            if(!i)await page.screenshot({path:'artifacts/installed-session-editor.png'});
            if(name==='Queue.txt'){
                const token='Round '+i;
                await page.keyboard.press(mod+'+a');
                await page.keyboard.insertText(token);
                const tab=page.locator('.lm-TabBar-tab:visible').filter({hasText:name}).first();
                await expect(tab).toHaveClass(/theia-mod-dirty/);
                await page.keyboard.press(mod+'+s');
                await expect.poll(()=>fs.readFileSync(path.join(project,name),'utf8').trim(),{timeout:15000}).toBe(token);
                // A successful write precedes Theia's save-complete notification.
                await expect(tab).not.toHaveClass(/theia-mod-dirty/,{timeout:15000});
                report.saves=(report.saves||0)+1;
            }
            if(i%4===1){
                await page.keyboard.press(mac?'Meta+Shift+p':'F1');
                await picker.waitFor();
                await page.keyboard.press('Escape');
                await picker.waitFor({state:'hidden'});
            }
            if(i%4===2){
                await page.locator('.chefo-welcome-icon:visible').first().click();
                await page.locator('.chef-action').filter({hasText:'Open Settings'}).first().click();
                await page.locator('.theia-settings-container:visible').first().waitFor();
                if(i===2)await page.screenshot({path:'artifacts/installed-session-settings.png'});
                await page.locator('.lm-TabBar-tab.lm-mod-current .lm-TabBar-tabCloseIcon:visible, .p-TabBar-tab.p-mod-current .p-TabBar-tabCloseIcon:visible').last().click();
                await page.locator('.theia-settings-container:visible').first().waitFor({state:'hidden'});
                await page.locator('.lm-TabBar-tab, .p-TabBar-tab').filter({hasText:name}).first().click();
            }
            await page.locator('.lm-TabBar-tab.lm-mod-current:visible').filter({hasText:name}).locator('.lm-TabBar-tabCloseIcon').click();
            await page.locator('.monaco-editor[data-uri*="'+name+'"]:visible').first().waitFor({state:'hidden'});
            i++;
            if(i%8===0){await sample();console.log('Completed',i,'opens in',elapsed(),'ms');}
            await page.waitForTimeout(Math.min(5000,Math.max(0,end-performance.now())));
        }while(performance.now()<end||i<8);
        await sample();
        if(profileMemory){
            await page.waitForTimeout(20000);
            await sample();
            await session.detach();
        }
        assert.ok(report.saves);
        assert.deepEqual(report.pageErrors,[]);
        report.completed=true;
    }catch(e){
        if(page)await page.screenshot({path:'artifacts/installed-session-failure.png'}).catch(()=>{});
        throw e;
    }finally{
        persist();
        await require('./close-installed.cjs')(app,page);
        fs.rmSync(root,{recursive:true,force:true,maxRetries:5,retryDelay:500});
    }
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1);});
