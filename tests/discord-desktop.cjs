// SPDX-License-Identifier: MIT
// A live run briefly publishes synthetic activity to the signed-in account.
// Never run --live without the account holder's explicit permission.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { _electron, expect } = require('@playwright/test');

const live = process.argv.includes('--live');
const executablePath = process.env.CHEFO_EXE || path.resolve('applications/electron/dist/win-unpacked/Chefo.exe');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'chefo-presence-'));
const config = path.join(profile, 'config');
const project = path.join(profile, 'Demo');
const settings = path.join(config, 'settings.json');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const flags = ['showFile', 'showLanguage', 'showElapsed', 'showProject', 'showEditing'];
fs.mkdirSync('artifacts', { recursive: true });
fs.mkdirSync(config);
fs.mkdirSync(path.join(project, '.theia'), { recursive: true });
fs.writeFileSync(path.join(project, 'demo.js'), 'console.log("Demo");\n');
fs.writeFileSync(path.join(project, '.theia/settings.json'), JSON.stringify({ 'discordRichPresence.showIdle': true }));
fs.writeFileSync(settings, JSON.stringify({ 'updates.checkForUpdates': false }));

async function run(restart) {
    const app = await _electron.launch({ executablePath, args: ['--electronUserData', profile, project],
        env: { ...process.env, APPDATA: profile, THEIA_CONFIG_DIR: config }, timeout: 30000 });
    let page;
    const errors = [];
    try {
        await app.evaluate(() => {
            globalThis.rpcResults = [];
            process.getBuiltinModule('node:diagnostics_channel').channel('chefo.discord.rpc')
                .subscribe(outcome => globalThis.rpcResults.push(outcome));
        });
        const results = () => app.evaluate(() => globalThis.rpcResults);
        await expect.poll(() => {
            page = app.windows().find(win => win.url().includes('index.html'));
            return Boolean(page);
        }, { timeout: 22000 }).toBe(true);
        page.on('pageerror', error => errors.push(error.message));
        page.setDefaultTimeout(12000);
        const win = await app.browserWindow(page);
        await win.evaluate(w => { w.unmaximize(); w.setSize(1360, 860); });
        if (!restart) {
            await page.locator('.workspace-trust-dialog button.main').click();
            await page.locator('.workspace-trust-dialog').waitFor({ state: 'hidden' });
            await delay(1800);
            await page.locator('.chef-find').click();
            await page.keyboard.type('demo.js');
            await delay(650);
            await page.keyboard.press('Enter');
            await page.locator('.monaco-editor[data-uri*="demo.js"]:visible').first().waitFor();
            await delay(1300);
        }
        if (restart) { await page.locator('.theia-app-sides:visible').first().waitFor(); await delay(1500); }
        if (!await page.locator('.theia-settings-container:visible').count()) {
            await page.locator('.chefo-welcome-icon:visible').first().click();
            await page.locator('.chef-action').filter({ hasText: 'Open Settings' }).first().click();
        }
        await page.locator('.theia-settings-container:visible').waitFor();
        await page.locator('.theia-TreeNodeSegment').filter({ hasText: /^Discord Rich Presence$/ }).first().click();
        const card = page.locator('.chef-rpc').first();
        const toggle = key => page.locator('[data-pref-id="discordRichPresence.' + key + '"] input').first();
        const master = toggle('enabled');
        await expect(card.locator('.chef-rpc-status')).toHaveText('Off');
        await expect(master).not.toBeChecked();
        await expect(toggle('showIdle')).not.toBeChecked();
        if (!restart) {
            for (const key of flags) {
                await expect(toggle(key)).not.toBeChecked();
                await toggle(key).check();
                await expect.poll(() => JSON.parse(fs.readFileSync(settings))['discordRichPresence.' + key]).toBe(true);
            }
        }
        for (const key of flags) { await expect(toggle(key)).toBeChecked(); }
        await expect(card.locator('.chef-rpc-state')).toHaveText('Demo · demo.js · JavaScript');
        await expect(card.locator('.chef-rpc-details')).toHaveText('Editing · Chefo');
        await expect(card.locator('.chef-rpc-badge')).toHaveAttribute('data-key', 'lang_javascript');
        await expect(card.locator('.chef-rpc-time')).toContainText('elapsed');
        expect(await results()).toEqual([]);
        console.log('PASS', restart ? 'Restart restored choices with sharing off' : 'Preview, user-only switches and offline defaults');
        await page.mouse.move(12, 10);
        await page.screenshot({ path: 'artifacts/discord-preview.png' });
        if (!restart) {
            const tab = label => page.locator('.lm-TabBar-tab:visible').filter({ hasText: label }).first();
            await tab('demo.js').click();
            await page.locator('.monaco-editor[data-uri*="demo.js"]:visible').first().waitFor();
            await tab('Settings').click();
            await expect(card.locator('.chef-rpc-status')).toHaveText('Off');
        }
        if (live && !restart) {
            await expect(card.locator('.chef-rpc-label')).toHaveText('Live preview');
            await expect(card.locator('.chef-rpc-state')).toHaveText('Demo · demo.js · JavaScript');
            const saved = JSON.parse(fs.readFileSync(settings));
            expect(saved['discordRichPresence.customText']).toBeUndefined();
            try {
                await master.check({ timeout: 2500 });
                await expect.poll(results, { timeout: 6500 }).toContain('accepted');
                await expect(card.locator('.chef-rpc-status')).toHaveText('Sharing', { timeout: 1000 });
                console.log('PASS Discord accepted the synthetic activity');
                await expect(card.locator('.chef-rpc-label')).toHaveText('Live preview');
                await toggle('showFile').uncheck({ timeout: 1500 });
                await expect(card.locator('.chef-rpc-state')).toHaveText('Demo · JavaScript', { timeout: 1200 });
                await expect.poll(async () => (await results()).filter(x => x === 'accepted').length,
                    { timeout: 3000, intervals: [100, 250] }).toBeGreaterThan(1);
                console.log('PASS Discord accepted the file privacy change');
            } finally {
                await master.uncheck({ timeout: 2500 });
                await expect.poll(results, { timeout: 2500 }).toContain('cleared');
                await expect(card.locator('.chef-rpc-status')).toHaveText('Off');
                console.log('PASS Discord acknowledged clearing the activity');
            }
            await toggle('showFile').check();
            await expect.poll(() => JSON.parse(fs.readFileSync(settings))['discordRichPresence.showFile']).toBe(true);
        }
        expect(errors).toEqual([]);
    } catch (err) {
        if (page) { await page.screenshot({ path: 'artifacts/discord-failure.png' }).catch(() => {}); }
        throw err;
    } finally {
        const stop = setTimeout(() => app.process().kill(), 6000);
        try { await app.close(); } finally { clearTimeout(stop); }
    }
}

(async () => {
    await run(false);
    await run(true);
})().catch(error => { console.error(error); process.exitCode = 1; });
