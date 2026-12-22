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
        const row = await require('./quick-open-render.cjs')(page, names, stress);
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
