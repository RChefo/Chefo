// SPDX-License-Identifier: MIT
// The --live option is only for an approved synthetic test with Discord running.
// No personal project or user settings are loaded by the fixture.
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { _electron, expect } = require('@playwright/test');
const navigation = process.argv.includes('--cursor');
const live = process.argv.includes('--live');
const exe = process.env.CHEFO_EXE || path.resolve('applications/electron/dist/win-unpacked/Chefo.exe');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'chefo-flow-'));
const config = path.join(profile, 'config');
const demo = path.join(profile, navigation ? 'Chefo' : 'Demo');
const example = path.join(profile, 'Example');
const workspace = path.join(profile, 'Samples.code-workspace');
const audit = path.join(profile, 'events.txt');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
for (const folder of [config, example, path.join(demo, '.vscode')]) { fs.mkdirSync(folder, { recursive: true }); }
fs.writeFileSync(audit, '');
fs.writeFileSync(workspace, JSON.stringify({ folders: [{ path: path.basename(demo) }, { path: 'Example' }] }));
fs.writeFileSync(path.join(demo, 'demo.js'), 'console.log("Demo");\n');
fs.writeFileSync(path.join(example, 'sample.py'), 'print("Example")\n');
fs.writeFileSync(path.join(example, 'other.unknownfmt'), 'Test\n');
fs.writeFileSync(path.join(demo, '.vscode/launch.json'), JSON.stringify({
    version: '0.2.0', configurations: [{ name: 'Debug demo', type: 'node', request: 'launch', stopOnEntry: true,
        program: '${workspaceFolder}/demo.js', console: 'internalConsole' }]
}));
const flags = ['showFile', 'showProject', 'showEditing', 'showDebugging', 'showLanguage', 'showElapsed', 'showIdle', 'showViews'];
if (navigation) {
    flags.push('showLine');
    fs.writeFileSync(path.join(demo, 'index.ts'), Array.from({ length: 90 }, (_, i) => 'const row' + (i+1) + ' = ' + (i+1) + ';').join('\n'));
}
const settings = { 'workbench.editor.enablePreview': false, 'updates.checkForUpdates': false, 'ai-features.AiEnable.enableAI': true };
for (const name of flags) { settings['discordRichPresence.' + name] = true; }
fs.writeFileSync(path.join(config, 'settings.json'), JSON.stringify(settings));
const events = () => fs.readFileSync(audit, 'utf8').trim().split('\n').filter(Boolean);
const count = () => events().filter(x => x === 'accepted').length;

async function exercise(restart = false) {
    const app = await _electron.launch({ executablePath: exe, args: [
        '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--electronUserData', profile, workspace
    ], env: { ...process.env, APPDATA: profile, THEIA_CONFIG_DIR: config } });
    let page;
    let done = false;
    try {
        await app.evaluate((_, file) => {
            globalThis.chefoChecks = [];
            process.getBuiltinModule('node:diagnostics_channel').channel('chefo.discord.confirmed').subscribe(match => {
                globalThis.chefoChecks.push({ match, at: Date.now() });
            });
            const io = process.getBuiltinModule('node:fs');
            process.getBuiltinModule('node:diagnostics_channel').channel('chefo.discord.rpc').subscribe(result => {
                if (['accepted', 'cleared', 'rejected'].includes(result)) { io.appendFileSync(file, result + '\n'); }
            });
        }, audit);
        await expect.poll(() => {
            page = app.windows().find(w => w.url().includes('index.html'));
            return Boolean(page);
        }, { timeout: 25000 }).toBe(true);
        const win = await app.browserWindow(page);
        await win.evaluate(w => {
            w.unmaximize();
            w.setSize(1360, 860);
            w.webContents.setBackgroundThrottling(false);
            w.hide();
        });
        page.setDefaultTimeout(12000);
        if (restart) {
            await expect.poll(count, { timeout: 22000 }).toBeGreaterThan(0);
            console.log('PASS restart restored synthetic presence from the isolated user settings');
            done = true;
            return;
        }
        await page.locator('.workspace-trust-dialog button.main').click();
        await page.locator('.workspace-trust-dialog').waitFor({ state: 'hidden' });
        await delay(2200);
        const select = async file => {
            const before = count();
            await page.locator('.chef-find').click();
            await page.keyboard.type(file);
            await delay(750);
            await page.keyboard.press('Enter');
            const editor = page.locator('.monaco-editor[data-uri*="' + file + '"]:visible').first();
            await editor.waitFor();
            await delay(1150);
            console.log('Editor', file);
            if (live && before > 0) {
                await expect.poll(count, { timeout: 6500 }).toBeGreaterThan(before);
                console.log('Discord acknowledged the switch to', file);
            }
        };
        await select('demo.js');
        await page.locator('.chefo-welcome-icon:visible').first().click();
        await page.locator('.chef-action').filter({ hasText: 'Open Settings' }).first().click();
        await page.locator('.theia-TreeNodeSegment').filter({ hasText: /^Discord Rich Presence$/ }).first().click();
        const card = page.locator('.chef-rpc').first();
        const master = page.locator('[data-pref-id="discordRichPresence.enabled"] input').first();
        await expect(card.locator('.chef-rpc-status')).toHaveText('Off');
        await expect(master).not.toBeChecked();
        expect(events()).toEqual([]);
        if (live) {
            await master.check();
            await expect.poll(count, { timeout: 6000 }).toBeGreaterThan(0);
        }
        // Keep the real preview intersecting the viewport when the Settings tab
        // is behind the editor. No input events, preferences or RPC calls are simulated.
        await card.evaluate(node => {
            Object.assign(node.style, { position: 'fixed', top: '80px', left: '20px',
                pointerEvents: 'none', opacity: '0.01', zIndex: '9999' });
            document.body.append(node);
        });
        const check = async (details, state, icon) => {
            await expect(card.locator('.chef-rpc-details')).toHaveText(details, { timeout: 6500 });
            if (state) { await expect(card.locator('.chef-rpc-state')).toHaveText(state); }
            if (icon) { await expect(card.locator('.chef-rpc-badge')).toHaveAttribute('data-key', icon); }
            console.log('PASS', details, state || '', icon || '');
        };
        if (navigation) {
            await require('./discord-navigation.cjs')({ page, card, app, live, select, check, count });
            done = true;
            return;
        }
        await select('sample.py');
        await check('Editing sample.py', 'In Example', 'lang_python');
        await select('other.unknownfmt');
        await check('Editing other.unknownfmt', 'In Example', 'lang_plaintext');
        await select('demo.js');
        await check('Editing demo.js', 'In Demo', 'lang_javascript');
        const confirmView = async (previous, label) => {
            await check(label, 'In Samples', 'workspace');
            await expect.poll(count, { timeout: 7500 }).toBeGreaterThan(previous);
            expect(await app.evaluate(() => globalThis.chefoChecks.at(-1)?.match)).toBe(true);
        };
        const beforeChat = count();
        await page.keyboard.press('Control+Alt+i');
        await page.locator('.chat-view-widget:visible').first().waitFor();
        await page.locator('.chat-view-widget:visible').first().click({ position: { x: 10, y: 20 } });
        await delay(950);
        if (live) { await confirmView(beforeChat, 'Using AI Chat'); }
        else { await expect(card.locator('.chef-rpc-label')).toHaveText('Preview · sample file'); }
        const beforeTerminal = count();
        await page.locator('[data-id="terminal:new"]').click();
        await page.getByPlaceholder('Select current working directory for new terminal').waitFor();
        await page.keyboard.press('Enter');
        await page.locator('.xterm:visible').first().waitFor();
        await delay(950);
        if (live) { await confirmView(beforeTerminal, 'Using Terminal'); }
        else { await expect(card.locator('.chef-rpc-label')).toHaveText('Preview · sample file'); }
        await page.locator('.monaco-editor[data-uri*="demo.js"]:visible .view-lines').first().click();
        await check('Editing demo.js', 'In Demo', 'lang_javascript');
        await page.locator('.theia-app-sides .codicon-debug-alt:visible').first().locator('..').click();
        await page.getByText(/Debug demo/).first().waitFor();
        await delay(4200);
        const before = count();
        await page.keyboard.press('F5');
        await expect(page.locator('#theia-left-content-panel')).toContainText(/paused on (breakpoint|entry)/i, { timeout: 25000 });
        if (live) { await expect.poll(count, { timeout: 7000 }).toBeGreaterThan(before); }
        await page.locator('.monaco-editor[data-uri*="demo.js"]:visible .view-lines').first().click();
        await check('Debugging demo.js', 'In Demo', 'lang_javascript');
        const beforeSettings = count();
        await page.locator('.lm-TabBar-tab:visible').filter({ hasText: 'Settings' }).first().click();
        if (live) { await confirmView(beforeSettings, 'Viewing Settings'); }
        console.log('PASS multi-root projects, three file modes and paused Node debugging');
        await page.keyboard.press('Shift+F5');
        await expect(card.locator('.chef-rpc-details')).not.toContainText('Debugging');
        await delay(4200);
        done = true;
    } catch (error) {
        if (page) { await page.screenshot({ path: 'artifacts/flow-failure.png' }).catch(() => {}); }
        throw error;
    } finally {
        const stop = setTimeout(() => app.process().kill(), 8000);
        try { await app.close(); } finally { clearTimeout(stop); }
        console.log('Transport outcomes', events().join(', ') || 'none');
        if (live && done) {
            expect(events()).not.toContain('rejected');
            expect(events().at(-1)).toBe('cleared');
            console.log('PASS clear acknowledged on app exit');
        }
    }
}
(async () => {
    await exercise();
    if (live && process.argv.includes('--restart')) {
        fs.writeFileSync(audit, '');
        await exercise(true);
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
