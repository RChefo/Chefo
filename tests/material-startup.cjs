// SPDX-License-Identifier: MIT
// Compare packaged Chefo releases with a new isolated user profile for each launch.
const { _electron, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const versions = { previous: process.argv[2], material: process.env.CHEFO_EXE || path.resolve('applications/electron/dist/win-unpacked/Chefo.exe') };
const metrics = { previous: [], material: [] };
async function measure(id) {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'chefo-benchmark-'));
    const config = path.join(profile, 'config');
    fs.mkdirSync(config);
    fs.writeFileSync(path.join(config, 'settings.json'), '{"updates.checkForUpdates":false}');
    const start = performance.now();
    const app = await _electron.launch({executablePath:path.resolve(versions[id]),
        args:['--electronUserData', profile, '--disable-background-timer-throttling','--disable-renderer-backgrounding'],
        env: { ...process.env, APPDATA:profile, THEIA_CONFIG_DIR:config }});
    try {
        let page;
        await expect.poll(()=>{
            page=app.windows().find(w=>w.url().includes('index.html'));
            return Boolean(page);
        },{intervals:[40],timeout:20000}).toBe(true);
        await (await app.browserWindow(page)).evaluate(w=>{w.webContents.setBackgroundThrottling(false);w.hide();});
        await page.locator('.chef-home:visible').first().waitFor({timeout:20000});
        const welcome = Math.round(performance.now() - start);
        await page.waitForFunction(()=>{
            const container=window.theia.container;
            const id=Array.from(container._bindingDictionary._map.keys()).find(k=>k?.prototype?.getConfiguredTheme);
            return Boolean(id && container.get(id).getDefinition('vs-seti'));
        }, undefined, {timeout:18000, polling:40});
        const extensions = Math.round(performance.now() - start);
        await page.waitForTimeout(2500);
        const sample=await app.evaluate(({app})=>app.getAppMetrics().reduce((total,proc)=>({
            processes:total.processes+1,
            workingSetKiB:total.workingSetKiB+(proc.memory.workingSetSize||0)
        }),{processes:0,workingSetKiB:0}));
        metrics[id].push({welcome,extensions,...sample});
        console.log(id, welcome, extensions);
    } finally { await app.close(); }
}
(async()=>{
    for (let i=0;i<5;i++) {
        for (const id of (i%2?['material','previous']:['previous','material'])) { await measure(id); }
    }
    for (const [name,rows] of Object.entries(metrics)) {
        for (const field of ['welcome','extensions']) {
            console.log(name,field,'median',rows.map(x=>x[field]).sort((a,b)=>a-b)[2]);
        }
    }
    fs.writeFileSync('artifacts/'+(process.env.CHEFO_REPORT || 'material-startup')+'.json', JSON.stringify(metrics,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
