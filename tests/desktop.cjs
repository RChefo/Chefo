// Exercise a real packaged Electron process, never a running user profile.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { _electron, expect: defaultExpect } = require('@playwright/test');
const expect = process.env.CI ? defaultExpect.configure({timeout:30000}) : defaultExpect;

const executablePath = process.env.CHEFO_EXE || path.resolve('applications/electron/dist/win-unpacked/Chefo.exe');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'chefo-desktop-'));
const config = path.join(profile, 'config');
const workspace = path.join(profile, 'kitchen');
const output = path.resolve('artifacts');
fs.mkdirSync(output, { recursive: true });
fs.mkdirSync(config);
fs.mkdirSync(path.join(workspace, '.vscode'), { recursive: true });
fs.writeFileSync(path.join(config, 'settings.json'), JSON.stringify({ 'updates.checkForUpdates': false }));
const git = path.join(path.dirname(executablePath), 'resources/git/cmd/git.exe');
execFileSync(git, ['init', '-b', 'main', workspace]);
const sample = path.join(workspace, 'sample.js');
fs.writeFileSync(sample, [
    'function prepare(order) {',
    "    const instructions = ['measure', 'mix', 'bake'];",
    '    return instructions.map(step => `${step} ${order}`);',
    '}',
    '',
    "console.log(prepare('sourdough'));",
    ''
].join('\n'));
fs.writeFileSync(path.join(workspace, '.vscode/launch.json'), JSON.stringify({
    version: '0.2.0',
    configurations: [{ name: 'Debug kitchen', type: 'node', request: 'launch',
        program: '${workspaceFolder}/sample.js', stopOnEntry: true, console: 'internalConsole' }]
}));
const delay = n => new Promise(resolve => setTimeout(resolve, n));
const check = label => console.log('PASS', label);

async function run(project) {
    const started = Date.now();
    const app = await _electron.launch({ executablePath,
        args: ['--electronUserData', profile, ...(project ? [workspace] : [])],
        env: { ...process.env, APPDATA: profile, THEIA_CONFIG_DIR: config }, timeout: 30000 });
    const errors = [];
    let page;
    try {
        await expect.poll(() => {
            page = app.windows().find(w => w.url().includes('index.html'));
            return Boolean(page);
        }, { timeout: process.env.CI ? 90000 : 20000 }).toBe(true);
        page.on('pageerror', err => { if (!errors.length) { console.error(err.stack); } errors.push(err.message); });
        page.setDefaultTimeout(process.env.CI ? 60000 : 12000);
        const win = await app.browserWindow(page);
        await win.evaluate(w => { w.unmaximize(); w.setSize(1360, 860); });
        const screenshot = async name => {
            await page.mouse.move(10, 11);
            await delay(330);
            await page.screenshot({ path: path.join(output, name + '.png') });
        };
        const press = key => page.keyboard.press(key);
        const action = label => page.locator('.chef-action').filter({ hasText: label }).first().click();
        const side = icon => page.locator('.theia-app-sides .codicon-' + icon + ':visible').first().locator('..').click();
        const text = value => page.getByText(value, { exact: true }).first().waitFor({ state: 'visible' });
        await page.locator('.chef-home').waitFor();
        check('Welcome rendered in ' + (Date.now() - started) + ' ms');
        await expect(page).toHaveTitle(/Chefo/);
        if (!project) {
            await text('Get started with AI');
            await screenshot('welcome');
            await require('./long-offer.cjs')(page);
            await action('Color Theme');
            await page.locator('.quick-input-widget:visible').waitFor();
            await page.keyboard.type('Chefo Flour');
            await delay(400);
            await press('Enter');
            await expect(page.locator('.chef-home')).toHaveCSS('background-color', 'rgb(255, 253, 248)');
            await screenshot('flour');
            await win.evaluate(w => w.setSize(655, 700));
            await delay(400);
            expect(await page.locator('.chef-home').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
            await screenshot('narrow');
            await win.evaluate(w => w.setSize(1360, 860));
            check('theme picker and narrow layout');
            await action('Color Theme');
            await page.locator('.quick-input-widget:visible').waitFor();
            await page.keyboard.type('no-such-theme-1843');
            await press('Escape');
            await delay(300);
            await expect(page.locator('.chef-home')).toHaveCSS('background-color', 'rgb(255, 253, 248)');
            check('empty theme results and cancelled preview');
            await action('Open Settings');
            await page.locator('.theia-settings-container:visible').waitFor();
            await screenshot('settings');
            await page.locator('.chefo-welcome-icon:visible').first().click();
            await action('AI Configuration');
            await text('Enable AI features');
            await screenshot('ai');
            check('settings and AI configuration');
            await page.locator('.chefo-welcome-icon:visible').first().click();
            await action('Color Theme');
            await page.locator('.quick-input-widget:visible').waitFor();
            await page.keyboard.type('Chefo Ember');
            await delay(400);
            await press('Enter');
            await expect(page.locator('.chef-home')).toHaveCSS('background-color', 'rgb(27, 28, 33)');
            await side('extensions');
            const builtins = page.locator('[id="vsx-extensions-view-container--vsx-extensions:builtin"]');
            await builtins.locator('.theia-header.header').first().click();
            await expect(builtins).toContainText('Debugger for Java', { timeout: 15000 });
            await expect(builtins).toContainText('TypeScript and JavaScript Language Features');
            await screenshot('extensions');
            check('extension host and bundled language extensions');
        } else {
            await page.locator('.workspace-trust-dialog').waitFor();
            await screenshot('trust');
            await page.locator('.workspace-trust-dialog button.main').click();
            await page.locator('.workspace-trust-dialog').waitFor({ state: 'hidden' });
            await delay(2200);
            await side('source-control');
            await expect(page.locator('#theia-left-content-panel')).toContainText('sample.js', { timeout: 20000 });
            await screenshot('git');
            check('source control detected changes');
            await side('search');
            await page.locator('textarea:visible').first().fill('sourdough');
            await press('Enter');
            await expect(page.locator('#theia-left-content-panel')).toContainText('sample.js');
            await screenshot('search');
            check('workspace text search');
            await side('files');
            await page.locator('.chef-find').click();
            await page.keyboard.type('sample.js');
            await delay(700);
            await press('Enter');
            await page.locator('.monaco-editor[data-uri*="sample.js"]:visible').first().waitFor();
            await delay(1400);
            await press('Control+End');
            await page.keyboard.insertText('// Chefo save test');
            await press('Control+s');
            await expect.poll(() => fs.readFileSync(sample, 'utf8')).toContain('Chefo save test');
            await screenshot('editor');
            check('file finder, Monaco editing and Ctrl+S persistence');
            await page.locator('[data-id="terminal:new"]').click();
            await page.locator('.xterm:visible').first().waitFor();
            await delay(2300);
            await screenshot('terminal');
            check('terminal opened');
            await side('debug-alt');
            await text('Debug kitchen');
            await press('F5');
            await expect(page.locator('#theia-left-content-panel')).toContainText(/paused on (breakpoint|entry)/i, { timeout: 25000 });
            await screenshot('debug');
            const colors = await page.locator('#theia-statusBar').evaluate(el => ({
                foreground: getComputedStyle(el.querySelector('.area .element:not(.has-background)')).color,
                background: getComputedStyle(el).backgroundColor
            }));
            console.log('Debug status', colors);
            await press('Shift+F5');
            await expect(page.locator('#theia-statusBar')).not.toHaveCSS('background-color', colors.background, { timeout: 12000 });
            check('Node debugger stopped at entry');
        }
        expect(errors).toEqual([]);
    } catch (err) {
        if (page) { await page.screenshot({ path: path.join(output, 'failure.png') }).catch(() => {}); }
        throw err;
    } finally {
        const stop = setTimeout(() => app.process().kill(), 18000);
        try { await app.close(); } finally { clearTimeout(stop); }
    }
}

(async () => {
    if (!process.argv.includes('--workspace-only')) { await run(false); }
    await run(true);
    console.log('Desktop regression suite passed.');
})().catch(err => { console.error(err); process.exitCode = 1; });
