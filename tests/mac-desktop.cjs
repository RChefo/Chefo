// SPDX-License-Identifier: MIT
const { _electron, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'chefo-native-'));
const config = path.join(dir,'settings');
fs.mkdirSync(config);
fs.writeFileSync(path.join(config,'settings.json'),JSON.stringify({'updates.checkForUpdates':false}));
(async()=>{
    const app = await _electron.launch({executablePath:process.env.CHEFO_EXE,
        args:['--user-data-dir='+dir,'--electronUserData',dir],env:{...process.env,THEIA_CONFIG_DIR:config},timeout:60000});
    try {
        let page;
        await expect.poll(()=>Boolean(page=app.windows().find(w=>w.url().includes('index.html'))),{timeout:60000}).toBe(true);
        await page.locator('.chef-home').first().waitFor({timeout:45000});
        const result=await app.evaluate(({Menu})=>({arch:process.arch,platform:process.platform,
            menu:Menu.getApplicationMenu()?.items.map(item=>({label:item.label,commands:item.submenu?.items.map(sub=>sub.label)}))}));
        console.log(JSON.stringify(result));
        expect(result.arch).toBe(process.env.EXPECT_ARCH);
        expect(result.platform).toBe('darwin');
        expect(result.menu[0].label).toBe('Chefo');
        expect(result.menu.length).toBeGreaterThan(3);
        await page.screenshot({path:'artifacts/mac-welcome.png'});
        await require('./long-offer.cjs')(page);
        await page.keyboard.press('Meta+Shift+p');
        await page.locator('.quick-input-widget, .quick-input-widget input').first().waitFor({timeout:10000});
        await page.keyboard.press('Escape');
        console.log('PASS native menu, architecture, startup and Command-Shift-P');
    } catch(e) {
        for (const [index,w] of app.windows().entries()) {
            await w.screenshot({path:'artifacts/mac-failure-'+index+'.png'}).catch(()=>{});
        }
        throw e;
    } finally { await app.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
