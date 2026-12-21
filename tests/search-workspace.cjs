// SPDX-License-Identifier: MIT
// Run the same installed executable with and without the streaming prefilter.
const { _electron, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const executablePath = process.env.CHEFO_EXE;
assert.ok(executablePath && fs.existsSync(executablePath), 'Set CHEFO_EXE to the installed executable');
const root = fs.mkdtempSync(path.join(os.tmpdir(),'chefo-query-sweep-'));
const project = path.join(root,'Kitchen');
const names = ['Saffron','Rosemary','Cumin','Marjoram','Thyme','Basil','Paprika','Coriander','Oregano','Cinnamon'];
const modes = {theia:[],rust:[]};
const stress = process.argv.includes('--stress');
const traces = {theia:[],rust:[]};

function generate() {
    fs.mkdirSync(project);
    for (let i=0;i<100;i++) {
        const dir = path.join(project,'module-'+i);
        fs.mkdirSync(dir);
        for (let n=0;n<100;n++) {
            fs.writeFileSync(path.join(dir,'config-'+n+'-extra.txt'),'');
        }
        if (i<names.length) { fs.writeFileSync(path.join(dir,names[i]+'.txt'),''); }
    }
}

async function measure(mode) {
    const profile = fs.mkdtempSync(path.join(root,'profile-'));
    const config = path.join(profile,'config');
    fs.mkdirSync(config);
    fs.writeFileSync(path.join(config,'settings.json'),JSON.stringify({
        'updates.checkForUpdates':false,'security.workspace.trust.enabled':false
    }));
    const app = await _electron.launch({
        executablePath, args:['--user-data-dir='+profile,'--electronUserData',profile,project],
        env:{...process.env,APPDATA:profile,THEIA_CONFIG_DIR:config,CHEFO_DISABLE_RUST_SEARCH:mode==='theia'?'1':'0'},
        timeout:60000
    });
    try {
        let page;
        await expect.poll(()=>Boolean(page=app.windows().find(w=>w.url().includes('index.html'))),
            {timeout:60000}).toBe(true);
        await page.locator('.chef-home:visible').first().waitFor({timeout:45000});
        const trust = page.locator('.workspace-trust-dialog button.main');
        if (await trust.isVisible()) { await trust.click(); }
        await (await app.browserWindow(page)).evaluate(w=>w.webContents.setBackgroundThrottling(false));
        await page.waitForTimeout(4000);
        await page.keyboard.press(process.platform==='darwin'?'Meta+p':'Control+p');
        const input = page.locator('.quick-input-widget:visible input').first();
        await input.waitFor({timeout:15000});
        if (stress) {
            await page.evaluate(()=>{
                const container = window.theia.container;
                const key = [...container._bindingDictionary._map.keys()].find(id=>
                    id?.prototype?.getPicks && id.prototype.compareItems && id.prototype.toItem);
                const picker = container.get(key);
                const original = picker.fileSearchService;
                window.chefoTrace = [];
                // Theia builds functions dynamically on each property read from its RPC proxy.
                picker.fileSearchService = {
                    async find(...args) {
                        const start = performance.now();
                        const matches = await original.find(...args);
                        window.chefoTrace.push({ term:args[0], rpcMs:+(performance.now()-start).toFixed(2), count:matches.length });
                        return matches;
                    }
                };
            });
        }
        const row = [];
        for (const name of Array(stress ? 5 : 1).fill(names).flat()) {
            // Start on actual input and measure the first matching rendered list entry.
            await input.evaluate((field,name)=>{
                const picker = field.closest('.quick-input-widget');
                window.chefoQueryTime = new Promise(resolve=>{
                    field.addEventListener('input',()=>{
                        const start = performance.now();
                        const timer = setTimeout(()=>{observer.disconnect();resolve(null);},10000);
                        const observer = new MutationObserver(()=>{
                            if ([...picker.querySelectorAll('.monaco-list-row')].some(el =>
                                el.getClientRects().length && el.textContent.includes(name+'.txt'))) {
                                observer.disconnect();
                                clearTimeout(timer);
                                resolve(performance.now()-start);
                            }
                        });
                        observer.observe(picker,{childList:true,subtree:true,characterData:true});
                    },{once:true,capture:true});
                });
            },name);
            await input.fill(name.toLowerCase());
            const duration = await page.evaluate(()=>window.chefoQueryTime);
            assert.ok(Number.isFinite(duration), 'Missing search result for '+name);
            row.push(+duration.toFixed(2));
        }
        modes[mode].push(row);
        if (stress) {
            const trace = await page.evaluate(()=>window.chefoTrace);
            assert.deepEqual(trace.map(e=>e.term),Array(5).fill(names).flat().map(n=>n.toLowerCase()));
            assert.ok(trace.every(e=>e.count===1));
            traces[mode].push(trace);
        }
        console.log(mode, row.length, 'queries, max',Math.max(...row));
    } finally { await app.close(); }
}

(async()=>{
    generate();
    for (let i=0;i<3;i++) {
        for (const mode of i%2 ? ['rust','theia'] : ['theia','rust']) { await measure(mode); }
    }
    fs.mkdirSync('artifacts',{recursive:true});
    const result = stress ? {modes,traces} : modes;
    fs.writeFileSync('artifacts/quick-open-'+(stress?'stress-':'')+process.platform+'-'+process.arch+'.json',JSON.stringify(result,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;})
    .finally(()=>fs.rmSync(root,{recursive:true,force:true,maxRetries:5,retryDelay:300}));
