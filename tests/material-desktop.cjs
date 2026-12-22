// SPDX-License-Identifier: MIT
// Packaged application and a throwaway workspace only, with no user preferences.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { _electron, expect } = require('@playwright/test');
const profile = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'chefo-icons-')));
const config = path.join(profile, 'config');
const workspace = path.join(profile, 'Kitchen');
const settings = path.join(config, 'settings.json');
const themeDir = path.join(config, 'builtin-themes/material-5.41.0/PKief.material-icon-theme/extension');
const manifest = () => JSON.parse(fs.readFileSync(path.join(themeDir, 'dist/material-icons.json')));
const delay = n => new Promise(resolve => setTimeout(resolve, n));
const executablePath = process.env.CHEFO_EXE || path.resolve('applications/electron/dist/win-unpacked/Chefo.exe');
const output = path.resolve('artifacts');
for (const dir of [config, workspace, output]) { fs.mkdirSync(dir, { recursive: true }); }
const prefs = { 'updates.checkForUpdates': false, 'breadcrumbs.enabled': true, 'workbench.editor.enablePreview': false };
const update = values => {
    // Preserve Theia's trustedFolders record when editing simulated user settings.
    const current = fs.existsSync(settings) ? require('jsonc-parser').parse(fs.readFileSync(settings,'utf8')) : prefs;
    fs.writeFileSync(settings, JSON.stringify({ ...current, ...values }));
};
update({});
const file = name => path.join(workspace, name);
const write = name => fs.writeFileSync(file(name), '/* Chefo */\n');
for (const dir of ['src', 'unknown-dir', '.github', '.github/workflows']) { fs.mkdirSync(file(dir)); }
for (const name of ['app.ts','test.js','package.json','README.md','sample.unknown42','src/main.py','.github/dependabot.yml','.github/workflows/task.yml']) { write(name); }

const auditIcons = require('./material-audit.cjs');
const projects = process.argv.includes('--projects');
const startPath = projects ? require('./material-projects.cjs').workspace(profile,workspace) : workspace;
const run = async () => {
    const started = Date.now();
    const app = await _electron.launch({ executablePath, args: ['--disable-background-timer-throttling',
        '--disable-renderer-backgrounding', '--electronUserData', profile, startPath],
        env: { ...process.env, APPDATA: profile, THEIA_CONFIG_DIR: config }, timeout: 90000 });
    for (const stream of [app.process().stdout,app.process().stderr]) { stream?.resume(); }
    let page;
    const errors = [];
    try {
        await expect.poll(() => {
            page = app.windows().find(w => w.url().includes('index.html'));
            return Boolean(page);
        }, { timeout: 60000 }).toBe(true);
        page.on('pageerror', e => errors.push(e.message));
        page.setDefaultTimeout(30000);
        const win = await app.browserWindow(page);
        await win.evaluate(w => { w.unmaximize(); w.setSize(1360, 860); w.webContents.setBackgroundThrottling(false); w.hide(); });
        await page.locator('.workspace-trust-dialog button.main').click({timeout:90000});
        await page.locator('.workspace-trust-dialog').waitFor({state:'hidden'});
        console.log('Workspace trust', Date.now() - started, 'ms');
        await page.locator('style.theia-icon-theme').first().waitFor({state:'attached',timeout:20000});
        console.log('Icon theme',Date.now()-started,'ms');
        await delay(1800);
        const themeState = await page.evaluate(() => {
            const c = window.theia.container;
            const ids = Array.from(c._bindingDictionary._map.keys());
            const service = ids.find(v => v?.prototype?.getConfiguredTheme);
            if (service) { window.icons = c.get(service); }
            return [Object.keys(c), window.icons?.current, Array.from(document.querySelectorAll('style.theia-icon-theme')).map(x=>x.innerText.slice(0,180)),
                Array.from(document.querySelectorAll('.theia-app-sides .lm-TabBar-tabIcon')).map(x=>x.className).slice(0,7)];
        });
        expect(themeState[1]).toBe('material-icon-theme');
        await page.locator('.theia-app-sides .codicon-files:visible').first().locator('..').click();
        const tree = page.locator('#theia-left-content-panel');
        const entry = name => tree.locator('.theia-TreeNodeContent').filter({ has: page.getByText(name, {exact:true}) }).last();
        const glyph = name => entry(name).locator('.file-icon').first();
        const icon = async (locator, name) => {
            const start = Date.now();
            await expect.poll(async () => {
                if (!await locator.count()) { return 'missing'; }
                return locator.first().evaluate(el => getComputedStyle(el, '::before').backgroundImage.split('/').at(-1)
                    .replace(/"\)$/, '').replace(/~[^.]+/, ''));
            }, {timeout:10000, intervals:[50,100,200]}).toBe(name + '.svg');
            console.log('PASS', name, Date.now()-start, 'ms');
        };
        const find=async()=>{
            if(process.platform==='darwin')await page.keyboard.press('Meta+p');
            else await page.locator('.chef-find').click();
            await page.locator('.quick-input-widget:visible input').first().waitFor();
        };
        const open = async name => {
            await find();
            const picker=page.locator('.quick-input-widget:visible').first();
            await picker.locator('input').first().fill(name);
            await picker.locator('.monaco-list-row').filter({hasText:name}).first().click();
            await picker.waitFor({state:'hidden'});
            await page.locator('.monaco-editor[data-uri*="' + name + '"]:visible').first().waitFor();
        };
        const tab = name => page.locator('.lm-TabBar-tab:visible').filter({ hasText: name }).locator('.lm-TabBar-tabIcon').first();
        const crumb = name => page.locator('.theia-breadcrumb-item:visible').filter({ hasText: name }).locator('.file-icon').first();
        const consistent = async (name, mark) => {
            await icon(glyph(name),mark);
            await icon(tab(name),mark);
            await icon(crumb(name),mark);
            console.log('PASS Explorer, tab and breadcrumb for',name);
        };
        if (projects) {
            await require('./material-projects.cjs').verify({page, open, consistent, icon, tab, tree, entry, glyph, crumb, workspace, profile, output});
            expect(errors).toEqual([]);
            return;
        }
        await icon(glyph('app.ts'), 'typescript');
        await icon(glyph('unknown-dir'),'folder');
        await icon(glyph('sample.unknown42'),'document');
        await icon(glyph('README.md'),'readme');
        await icon(glyph('package.json'),'nodejs');
        const before = manifest();
        const audit = process.argv.includes('--quick') ? {total:0, failed:[]} : await auditIcons(page,before);
        console.log('Audited',audit.total,'decoded',audit.decoded,'mismatches',audit.failed.length, audit.failed.slice(0,2));
        if (audit.total) fs.writeFileSync(path.join(output, 'material-audit.json'), JSON.stringify(audit,null,2));
        expect(audit.failed).toEqual([]);
        if(process.argv.includes('--audit-only')){
            expect(audit.total).toBeGreaterThan(13000);
            expect(audit.decoded).toBe(audit.definitions);
            await page.screenshot({path:path.join(output,'material-after-audit.png'),timeout:30000});
            expect(errors).toEqual([]);
            return;
        }
        await open('app.ts');
        await consistent('app.ts', 'typescript');
        await page.screenshot({path:path.join(output,'material-open.png')});
        write('scratch.js');
        await icon(glyph('scratch.js'),'javascript');
        fs.renameSync(file('scratch.js'),file('scratch.rs'));
        await icon(glyph('scratch.rs'),'rust');
        await expect(entry('scratch.js')).toHaveCount(0);
        fs.mkdirSync(file('scratchdir'));
        await icon(glyph('scratchdir'),'folder');
        fs.renameSync(file('scratchdir'),file('docs'));
        await icon(glyph('docs'),'folder-docs');
        await entry('.github').dblclick();
        await icon(glyph('workflows'),'folder-gh-workflows');
        fs.renameSync(file('.github/workflows'),file('workflows'));
        await expect(entry('workflows')).toHaveCount(1);
        await icon(glyph('workflows'),'folder');
        fs.mkdirSync(file('.config'));
        write('.config/notes.txt');
        write('graphqlrc.json');
        await icon(glyph('graphqlrc.json'),'json');
        await entry('.config').dblclick();
        await delay(420);
        fs.renameSync(file('graphqlrc.json'),file('.config/graphqlrc.json'));
        await icon(glyph('graphqlrc.json'),'graphql');
        await entry('src').dblclick();
        await icon(glyph('src'),'folder-src-open');
        await open('main.py');
        await consistent('main.py','python');
        await icon(crumb('src'),'folder-src');
        await page.screenshot({path:path.join(output,'material-folders.png')});
        await tab('app.ts').click();
        await consistent('app.ts','typescript');
        const custom = { 'material-icon-theme.files.associations':{'app.ts':'python','*.unknown42':'rust'},
            'material-icon-theme.folders.associations':{'unknown-dir':'src'} };
        update(custom);
        await consistent('app.ts','python');
        await icon(glyph('unknown-dir'),'folder-src');
        await icon(glyph('sample.unknown42'),'rust');
        await page.screenshot({path:path.join(output,'material-custom.png')});
        await find();
        await page.keyboard.type('app.ts');
        await icon(page.locator('.quick-input-list-row:visible .file-icon'),'python');
        await page.keyboard.press('Escape');
        console.log('PASS live customizations including Quick Open');
        update({'workbench.iconTheme':'vs-seti'});
        await expect.poll(()=>page.evaluate(()=>window.icons.current)).toBe('vs-seti');
        await expect.poll(()=>tab('app.ts').evaluate(el=>getComputedStyle(el,'::before').backgroundImage)).toBe('none');
        update({'workbench.iconTheme':'none'});
        await expect.poll(()=>page.evaluate(()=>window.icons.current)).toBe('none');
        await expect(page.locator('style.theia-icon-theme')).toHaveCount(0);
        update({'workbench.iconTheme':'material-icon-theme'});
        await expect.poll(()=>page.evaluate(()=>window.icons.current)).toBe('material-icon-theme');
        await consistent('app.ts','python');
        console.log('PASS switch Material to Seti to None and back');
        update({'material-icon-theme.files.associations':{}, 'material-icon-theme.folders.associations':{}});
        await consistent('app.ts','typescript');
        await icon(glyph('unknown-dir'),'folder');
        await icon(glyph('sample.unknown42'),'document');
        update({'material-icon-theme.hidesExplorerArrows':true, 'material-icon-theme.folders.theme':'classic'});
        await icon(glyph('docs'),'folder');
        await expect.poll(()=>page.evaluate(()=>window.icons.getCurrent().hidesExplorerArrows)).toBe(true);
        update({'material-icon-theme.hidesExplorerArrows':false, 'material-icon-theme.folders.theme':'specific'});
        await icon(glyph('docs'),'folder-docs');
        await expect.poll(()=>page.evaluate(()=>window.icons.getCurrent().hidesExplorerArrows)).toBe(false);
        console.log('PASS live folder style and disclosure controls');
        const tweaks = {
            'material-icon-theme.folders.color':'#ee6655', 'material-icon-theme.rootFolders.color':'#33ab67',
            'material-icon-theme.files.color':'#8888ff', 'material-icon-theme.opacity':0.85,
            'material-icon-theme.saturation':0.8, 'material-icon-theme.activeIconPack':'react',
            'material-icon-theme.files.customClones':[{name:'chefo-rust',base:'rust',color:'#00aaff',fileNames:['scratch.rs']}]
        };
        update(tweaks);
        await expect.poll(()=>{try {return manifest().fileNames['scratch.rs'];} catch {return '';}},
            {timeout:20000}).toContain('chefo-rust');
        await expect.poll(()=>glyph('scratch.rs').evaluate(el=>getComputedStyle(el,'::before').backgroundImage),
            {timeout:10000}).toContain('chefo-rust');
        await expect.poll(()=>glyph('unknown-dir').evaluate(el=>getComputedStyle(el,'::before').backgroundImage)).toContain('~');
        console.log('PASS customized colors, opacity, saturation, React pack and file clone regenerated');
        await page.screenshot({path:path.join(output,'material-clone.png')});
        expect(errors).toEqual([]);
        console.log('PASS no renderer errors');
    } catch (e) {
        if (page) { await page.screenshot({ path: path.join(output, 'material-failure.png') }).catch(()=>{}); }
        throw e;
    } finally {
        const stop = setTimeout(() => app.process().kill(), 8000);
        try { await app.close(); } finally { clearTimeout(stop); }
    }
};
run().catch(e=>{console.error(e);process.exitCode=1;});
