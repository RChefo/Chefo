// SPDX-License-Identifier: MIT
// Compare an unchanged executable (if supplied) with the candidate using fresh profiles.
const { _electron, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const candidate = process.env.CHEFO_EXE || path.resolve('applications/electron/dist/rust/win-unpacked/Chefo.exe');
const baseline = process.argv[2];
const output = path.resolve('artifacts');
const samples = { before: [], after: [] };
fs.mkdirSync(output,{recursive:true});

async function launch(mode) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chefo-query-'));
    const config = path.join(dir,'config');
    const project = path.join(dir,'Kitchen');
    fs.mkdirSync(config);
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(config,'settings.json'), JSON.stringify({
        'updates.checkForUpdates':false,'security.workspace.trust.enabled':false
    }));
    for (const file of ['LemonSyrup.ts','miso-rice.ts','雪cake.ts','old-junk.ts']) {
        fs.writeFileSync(path.join(project,file),'export const order = 1\n');
    }
    fs.writeFileSync(path.join(project,'.gitignore'),'old-*\n');
    const env = {...process.env, APPDATA:dir,THEIA_CONFIG_DIR:config};
    if (!baseline && mode==='before') { env.CHEFO_DISABLE_RUST_SEARCH='1'; }
    else { delete env.CHEFO_DISABLE_RUST_SEARCH; }
    const started = performance.now();
    const app = await _electron.launch({
        executablePath:mode==='before' && baseline ? path.resolve(baseline) : candidate,
        args:['--user-data-dir='+dir,'--electronUserData',dir,project],
        env, timeout:60000
    });
    try {
        let page;
        await expect.poll(()=>Boolean(page=app.windows().find(w=>w.url().includes('index.html'))),
            {timeout:60000,intervals:[40]}).toBe(true);
        await (await app.browserWindow(page)).evaluate(w=>{w.webContents.setBackgroundThrottling(false);});
        await page.locator('.chef-home:visible').first().waitFor({timeout:45000});
        const welcomeMs = Math.round(performance.now()-started);
        await page.waitForTimeout(2500);
        const metrics = await app.evaluate(({app})=> {
            const rows = app.getAppMetrics();
            return { processes:rows.length, workingSetKiB:rows.reduce((s,r)=>s+r.memory.workingSetSize,0),
                cpuSeconds:rows.every(r=>r.cpu.cumulativeCPUUsage!==undefined)
                    ? rows.reduce((s,r)=>s+r.cpu.cumulativeCPUUsage,0) : null };
        });
        const trust = page.locator('.workspace-trust-dialog button.main');
        if (await trust.isVisible()) { await trust.click(); }
        await page.keyboard.press(process.platform==='darwin'?'Meta+p':'Control+p');
        const picker = page.locator('.quick-input-widget:visible').first();
        const input = picker.locator('input').first();
        await input.waitFor({timeout:12000});
        const result = name=>picker.locator('.monaco-list-row').filter({hasText:name}).first();
        const t = performance.now();
        await input.fill('lmsyr');
        await result('LemonSyrup.ts').waitFor({timeout:15000});
        const firstQueryMs = Math.round(performance.now()-t);
        await input.fill('old-junk');
        await input.fill('cre');
        await input.fill('miso');
        await result('miso-rice.ts').waitFor();
        await expect(result('LemonSyrup.ts')).toBeHidden();
        await input.fill('雪cake');
        await result('雪cake.ts').waitFor();
        await input.fill('lmsyr');
        await result('LemonSyrup.ts').waitFor();
        await page.keyboard.press('Enter');
        await page.locator('.lm-TabBar-tab, .p-TabBar-tab').filter({hasText:'LemonSyrup.ts'}).first().waitFor({timeout:30000});
        const sample = { welcomeMs, ...metrics, firstQueryMs };
        samples[mode].push(sample);
        console.log(mode, JSON.stringify(sample));
    } catch(error) {
        for (const w of app.windows()) {
            if (w.url().includes('index.html')) { await w.screenshot({path:path.join(output,'search-failed.png')}).catch(()=>{}); }
        }
        throw error;
    } finally {
        await app.close();
        fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:300});
    }
}
(async()=>{
    for (let i=0; i<Number(process.env.CHEFO_LAUNCH_ROUNDS || 1); i++) {
        for (const mode of i%2 ? ['after','before'] : ['before','after']) { await launch(mode); }
    }
    fs.writeFileSync(path.join(output,'search-desktop-'+process.platform+'-'+process.arch+'.json'),JSON.stringify(samples,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
