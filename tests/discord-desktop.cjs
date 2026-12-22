// SPDX-License-Identifier: MIT
// A live run briefly publishes synthetic activity to the signed-in account.
// Never run --live without the account holder's explicit permission.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { _electron, expect } = require('@playwright/test');

const live = process.argv.includes('--live');
const executablePath = process.env.CHEFO_EXE || path.resolve('applications/electron/dist/win-unpacked/Chefo.exe');
const profile = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'chefo-presence-')));
const config = path.join(profile, 'config');
const project = path.join(profile, 'Demo');
const settings = path.join(config, 'settings.json');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const flags = ['showFile', 'showLine', 'showLanguage', 'showElapsed', 'showProject', 'showEditing'];
fs.mkdirSync('artifacts', { recursive: true });
fs.mkdirSync(config);
fs.mkdirSync(path.join(project, '.theia'), { recursive: true });
fs.writeFileSync(path.join(project, 'demo.js'), 'console.log("Demo");\n');
fs.writeFileSync(path.join(project, '.theia/settings.json'), JSON.stringify({ 'discordRichPresence.showIdle': true }));
fs.writeFileSync(settings, JSON.stringify({ 'updates.checkForUpdates': false }));

async function run(restart) {
    const app = await _electron.launch({ executablePath, args: ['--disable-background-timer-throttling',
        '--disable-renderer-backgrounding', '--electronUserData', profile, project],
        env: { ...process.env, APPDATA: profile, THEIA_CONFIG_DIR: config }, timeout: 90000 });
    for (const stream of [app.process().stdout,app.process().stderr]) { stream?.resume(); }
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
        }, { timeout: 60000 }).toBe(true);
        page.on('pageerror', error => errors.push(error.message));
        page.setDefaultTimeout(30000);
        const win = await app.browserWindow(page);
        await win.evaluate(w => { w.unmaximize(); w.setSize(1360, 860); });
        if (process.argv.includes('--background')) {
            await win.evaluate(w => { w.webContents.setBackgroundThrottling(false); w.hide(); });
        }
        if (!restart) {
            await page.locator('.workspace-trust-dialog button.main').click();
            await page.locator('.workspace-trust-dialog').waitFor({ state: 'hidden' });
            await delay(1800);
            await page.locator('.chef-find').click();
            const picker=page.locator('.quick-input-widget:visible').first();
            await picker.locator('input').first().fill('demo.js');
            await picker.locator('.monaco-list-row').filter({hasText:'demo.js'}).first().click();
            await picker.waitFor({state:'hidden'});
            await page.locator('.monaco-editor[data-uri*="demo.js"]:visible').first().waitFor();
            await delay(1300);
        }
        if (restart) { await page.locator('.theia-app-sides:visible').first().waitFor({timeout:90000}); await delay(1500); }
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
        await expect(card.locator('.chef-rpc-name')).toHaveText('Visual Studio Code');
        if (!restart) {
            await expect(card.locator('.chef-rpc-state')).toBeEmpty();
            await expect(card.locator('.chef-rpc-time')).toBeEmpty();
            await expect(card.locator('.chef-rpc-details')).toHaveText('In Chefo');
            await expect(card.locator('.chef-rpc-badge')).toHaveAttribute('data-key', 'file');
            for (const key of ['showDebugging', 'showIdle', 'hideWhenIdle', 'showViews']) {
                await expect(toggle(key)).not.toBeChecked();
                await toggle(key).check();
                await expect.poll(() => JSON.parse(fs.readFileSync(settings))['discordRichPresence.' + key]).toBe(true);
                await toggle(key).uncheck();
                await expect.poll(() => Boolean(JSON.parse(fs.readFileSync(settings))['discordRichPresence.' + key])).toBe(false);
            }
            const custom = toggle('customText');
            await custom.fill('Demo session');
            await custom.press('Tab');
            await expect(card.locator('.chef-rpc-details')).toHaveText('Demo session');
            await custom.fill('');
            await custom.press('Tab');
            await expect(card.locator('.chef-rpc-details')).toHaveText('In Chefo');
            const minutes = toggle('idleMinutes');
            await minutes.fill('1');
            await minutes.press('Tab');
            await expect.poll(() => JSON.parse(fs.readFileSync(settings))['discordRichPresence.idleMinutes']).toBe(1);
            if (!live && process.argv.includes('--idle-check')) {
                // A hidden window can still receive focus or input on hosted desktops.
                // Measure inactivity in the renderer without recording input values.
                await page.evaluate(() => {
                    window.idleTestInput = { type: 'start', at: Date.now() };
                    for (const type of ['keydown', 'pointerdown', 'pointermove', 'wheel', 'focus']) {
                        window.addEventListener(type, () => {
                            window.idleTestInput = { type, at: Date.now() };
                        }, { passive: true, capture: type !== 'focus' });
                    }
                });
                const waitForIdle = async (locator, text) => {
                    // On compact Mac displays the underlying checkbox can be
                    // several screens below the preview. The offline preview
                    // intentionally suspends timers while out of view.
                    await card.scrollIntoViewIfNeeded();
                    await expect(card).toBeInViewport();
                    try {
                        await expect(locator).toHaveText(text, { timeout: 125000 });
                    } finally {
                        console.log('Idle observation', await page.evaluate(() => ({
                            lastEvent: window.idleTestInput.type,
                            inactiveMs: Date.now() - window.idleTestInput.at,
                            visibility: document.visibilityState
                        })));
                    }
                };
                await toggle('showIdle').check();
                await expect.poll(() => JSON.parse(fs.readFileSync(settings))['discordRichPresence.showIdle']).toBe(true);
                await waitForIdle(card.locator('.chef-rpc-details'), 'Idle');
                await page.mouse.move(300, 330);
                await expect(card.locator('.chef-rpc-details')).toHaveText('In Chefo');
                await toggle('hideWhenIdle').check();
                await expect.poll(() => JSON.parse(fs.readFileSync(settings))['discordRichPresence.hideWhenIdle']).toBe(true);
                await page.mouse.move(320, 345);
                await waitForIdle(card.locator('.chef-rpc-name'), 'Activity hidden while idle');
                await page.mouse.move(300, 380);
                await expect(card.locator('.chef-rpc-name')).toHaveText('Visual Studio Code');
                await toggle('hideWhenIdle').uncheck();
                await expect.poll(() => Boolean(JSON.parse(fs.readFileSync(settings))['discordRichPresence.hideWhenIdle'])).toBe(false);
                await toggle('showIdle').uncheck();
                await expect.poll(() => Boolean(JSON.parse(fs.readFileSync(settings))['discordRichPresence.showIdle'])).toBe(false);
                console.log('PASS actual idle timers, hiding while idle and resuming after input');
            }
            await minutes.fill('5');
            await minutes.press('Tab');
            await expect.poll(() => JSON.parse(fs.readFileSync(settings))['discordRichPresence.idleMinutes'] ?? 5).toBe(5);
            console.log('PASS empty profile, custom text, mode switches and idle threshold');
            for (const key of flags) {
                await expect(toggle(key)).not.toBeChecked();
                await toggle(key).check();
                await expect.poll(() => JSON.parse(fs.readFileSync(settings))['discordRichPresence.' + key]).toBe(true);
            }
        }
        for (const key of flags) { await expect(toggle(key)).toBeChecked(); }
        await expect(card.locator('.chef-rpc-state')).toHaveText('In Demo');
        await expect(card.locator('.chef-rpc-details')).toHaveText('Editing demo.js - Line 42');
        await toggle('showFile').uncheck();
        await expect(card.locator('.chef-rpc-details')).toHaveText('Editing - Line 42');
        await toggle('showFile').check();
        await expect.poll(() => JSON.parse(fs.readFileSync(settings))['discordRichPresence.showFile']).toBe(true);
        await toggle('showLine').uncheck();
        await expect(card.locator('.chef-rpc-details')).toHaveText('Editing demo.js');
        await expect.poll(() => Boolean(JSON.parse(fs.readFileSync(settings))['discordRichPresence.showLine'])).toBe(false);
        await toggle('showLine').check();
        await expect(card.locator('.chef-rpc-details')).toHaveText('Editing demo.js - Line 42');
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
            await expect(card.locator('.chef-rpc-state')).toHaveText('In Demo');
            const saved = JSON.parse(fs.readFileSync(settings));
            expect(saved['discordRichPresence.customText'] ?? '').toBe('');
            try {
                await master.check({ timeout: 2500 });
                await expect.poll(results, { timeout: 6500 }).toContain('accepted');
                await expect(card.locator('.chef-rpc-status')).toHaveText('Sharing', { timeout: 1000 });
                console.log('PASS Discord accepted the synthetic activity');
                await expect(card.locator('.chef-rpc-label')).toHaveText('Live preview');
                await expect(card.locator('.chef-rpc-details')).toHaveText('Chefo');
                await toggle('showViews').check();
                await expect(card.locator('.chef-rpc-details')).toHaveText('Viewing Settings');
                await expect(card.locator('.chef-rpc-state')).toHaveText('In Demo');
                const acknowledgements = async () => (await results()).filter(x => x === 'accepted').length;
                await expect.poll(acknowledgements).toBeGreaterThan(1);
                const previous = await acknowledgements();
                await toggle('showProject').uncheck();
                await expect(card.locator('.chef-rpc-state')).toHaveText('In Chefo');
                await expect.poll(acknowledgements).toBeGreaterThan(previous);
                console.log('PASS Settings dropped stale editor data and project privacy updated live');
                if (process.argv.includes('--matrix')) {
                    const minutes = toggle('idleMinutes');
                    await minutes.fill('1');
                    await minutes.press('Tab');
                    await toggle('hideWhenIdle').check();
                    await expect(card.locator('.chef-rpc-status')).toHaveText('Paused', { timeout: 80000 });
                    await expect.poll(results).toContain('cleared');
                    await page.mouse.move(300, 300);
                    await expect(card.locator('.chef-rpc-status')).toHaveText('Sharing');
                    console.log('PASS Discord acknowledged idle clearing and resumed after input');
                }
            } finally {
                const clears = async () => (await results()).filter(value => value === 'cleared').length;
                const before = await clears();
                const start = Date.now();
                await master.uncheck({ timeout: 2500 });
                await expect.poll(clears, { timeout: 2500 }).toBeGreaterThan(before);
                await expect(card.locator('.chef-rpc-status')).toHaveText('Off');
                console.log('PASS Discord acknowledged clearing the activity within', Date.now() - start, 'ms');
            }
            for (const key of flags) {
                await toggle(key).check();
                await expect.poll(() => JSON.parse(fs.readFileSync(settings))['discordRichPresence.' + key]).toBe(true);
            }
            await toggle('hideWhenIdle').uncheck();
            await toggle('showViews').uncheck();
        }
        expect(errors).toEqual([]);
    } catch (err) {
        if (page) { await page.screenshot({ path: 'artifacts/discord-failure.png' }).catch(() => {}); }
        throw err;
    } finally {
        await require('./close-installed.cjs')(app,page);
    }
}

(async () => {
    await run(false);
    await run(true);
})().then(()=>process.exit(0),error => { console.error(error); process.exit(1); });
