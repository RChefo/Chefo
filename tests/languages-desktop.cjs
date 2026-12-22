// SPDX-License-Identifier: MIT
const { _electron, expect } = require('@playwright/test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const executablePath = process.env.CHEFO_EXE;
if (!executablePath || !fs.existsSync(executablePath)) { throw Error('Set CHEFO_EXE to the installed Windows executable'); }
const clean = process.env.CHEFO_CLEAN_PATH === '1';
// Theia canonicalizes workspace roots. Use the same spelling when a test
// extension opens an editor (Windows can expose an 8.3 TEMP alias).
const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'chefo-languages-')));
const config = path.join(dir, 'config');
const root = path.join(dir, 'Sample');
const artifact = path.resolve('artifacts', process.env.CHEFO_REPORT || 'languages');
fs.mkdirSync(config);
fs.mkdirSync(root);
fs.writeFileSync(path.join(dir, '.fixture'), '');
fs.writeFileSync(path.join(config, 'settings.json'), JSON.stringify({
    ...(process.argv.includes('--switches') ? require('./switches-desktop.cjs').initial : {}),
    'updates.checkForUpdates': false, 'local-history.path':path.join(dir,'history') }));
fs.writeFileSync(path.join(root, 'go.mod'), 'module example.org/sample\n\ngo 1.25\n');
fs.writeFileSync(path.join(root, 'tsconfig.json'), '{"compilerOptions":{"strict":true,"allowJs":true,"checkJs":true,"noEmit":true}}');
const appResources = process.platform === 'darwin' ? path.resolve(path.dirname(executablePath),'../Resources') : path.join(path.dirname(executablePath),'resources');
const ids = { plaintext: '.txt' };
const sources = { plaintext: 'Monaco' };
for (const folder of ['plugins','language-tools']) {
    const base = path.join(appResources,'app',folder);
    for (const name of fs.readdirSync(base)) {
        const file = path.join(base, name, 'extension/package.json');
        if (!fs.existsSync(file)) { continue; }
        const pkg = JSON.parse(fs.readFileSync(file));
        for (const l of pkg.contributes?.languages || []) {
            if (!l.id) { continue; }
            ids[l.id] ||= l.extensions?.[0] || '';
            sources[l.id] ||= name;
        }
    }
}
Object.assign(ids, { json: '.json', jsonc: '.jsonc', dockercompose: '.yml', graphql: '.graphql', vue: '.vue',
    javascript: '.js', javascriptreact: '.jsx', typescript: '.ts', typescriptreact: '.tsx', python: '.py', ignore: '.gitignore' });
const sleep = n => new Promise(r => setTimeout(r,n));
let page, serial = 0;
async function probe(op, extra = {}, timeout = 6000) {
    const message = { op, ...extra, serial: ++serial };
    const reply = path.join(dir, message.serial + '.json');
    fs.writeFileSync(path.join(dir, 'tmp'), JSON.stringify(message));
    fs.renameSync(path.join(dir, 'tmp'), path.join(dir, 'request.json'));
    const start = Date.now();
    while (!fs.existsSync(reply)) {
        if (Date.now() - start > timeout) { throw Error('timeout ' + op); }
        await sleep(15);
    }
    const response = JSON.parse(fs.readFileSync(reply));
    if (response.error) { throw Error(op + ' ' + response.error); }
    return response.result;
}
async function edit(start, key, value, wait = 0) {
    return page.evaluate(async ({ start, key, value, wait }) => {
        const control = window.chefoEditors.currentEditor.editor.getControl();
        const model = control.getModel();
        if (start !== null) {
            model.setValue(start);
            control.setPosition(model.getPositionAt(start.length));
        }
        if (key) {
            control.trigger('keyboard', key, key === 'paste' ? { text: value, pasteOnNewLine: false,
                multicursorText: null, mode: null } : { text: value });
        }
        if (wait) { await new Promise(resolve => setTimeout(resolve, wait)); }
        return model.getValue().replace(/\r/g,'');
    }, { start, key, value, wait });
}
const report = { cleanPath:clean, version: require('../package.json').version, installed: path.basename(executablePath),
    modes: Object.keys(ids).length, errors: [], rows: [] };
const persist = () => fs.writeFileSync(artifact + '.json', JSON.stringify(report,null,2));
const special = { 'go.mod':'go.mod', 'go.sum':'go.sum', 'go.work':'go.work', 'go.asm':'test.s', 'git-rebase':'git-rebase-todo',
    ignore:'.gitignore', makefile:'Makefile', dotenv:'.env',  dockerfile:'Dockerfile', dockercompose:'docker-compose.yml', java:'Example.java', 'git-commit':'COMMIT_EDITMSG' };
async function run() {
    console.log('Profile', dir, 'modes', Object.keys(ids).length);
    const app = await _electron.launch({executablePath, args:['--user-data-dir='+dir,'--disable-background-timer-throttling',
        '--disable-renderer-backgrounding','--electronUserData',dir,root], env:{...(clean ? Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toUpperCase() !== 'PATH')) : process.env), APPDATA:dir,
        ...(clean ? { PATH: process.platform==='darwin'?'/usr/bin:/bin:/usr/sbin:/sbin':[process.env.SystemRoot, path.join(process.env.SystemRoot,'System32'),
            path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0')].join(';'),
            GOPATH:path.join(dir,'gopath'), GOCACHE:path.join(dir,'gocache'),
            RUSTUP_HOME:path.join(dir,'rustup'), CARGO_HOME:path.join(dir,'cargo') } : {}),
        ...(process.argv.includes('--migration') ? {USERPROFILE:dir,HOME:dir} : {}),
        THEIA_CONFIG_DIR:config, THEIA_PLUGINS:'local-dir:' + path.resolve('tests/language-fixture'), CHEFO_FIXTURE:dir }, timeout:30000});
    app.process().once('exit',(code,signal)=>console.log('Application exit',code,signal));
    for (const stream of [app.process().stdout,app.process().stderr]) {
        stream.on('data',chunk => fs.appendFileSync(artifact + '.log',chunk));
    }
    try {
        report.version=await app.evaluate(({app})=>app.getVersion());
        await expect.poll(() => Boolean(page=app.windows().find(w=>w.url().includes('index.html'))),{timeout:60000}).toBe(true);
        page.on('pageerror', e => report.errors.push(e.message));
        page.on('console', m => { if (m.type()==='error') { fs.appendFileSync(artifact+'.log',m.text().slice(0,600)+'\n'); } });
        const win = await app.browserWindow(page);
        await win.evaluate(w=>{w.unmaximize();w.setSize(1360,860);w.webContents.setBackgroundThrottling(false);w.hide();});
        await page.locator('.workspace-trust-dialog button.main').click({timeout:90000});
        await expect.poll(()=>fs.existsSync(path.join(dir,'ready')),{timeout:30000}).toBe(true);
        const ok = await page.evaluate(() => {
            const c = window.theia.container;
            const manager = Array.from(c._bindingDictionary._map.keys()).find(k => k?.prototype?.getByUri &&
                Object.getOwnPropertyDescriptor(k.prototype,'currentEditor'));
            if (manager) { window.chefoEditors = c.get(manager); }
            return Boolean(manager);
        });
        if (!ok) { throw Error('No editor manager'); }
        const list = process.argv.slice(2);
        report.catalog = Object.keys(ids).sort();
        if (list[0] === '--services') {
            const source=list.includes('--source-history');
            report.services=await probe('services',{id:source?'source':'installed'},90000);
            persist();
            if (process.env.SESSION_VERSION)expect(report.version).toBe(process.env.SESSION_VERSION);
            if (process.env.EXPECT_NATIVE==='1')expect(report.services.loaded).toBe(true);
            console.log('Installed host native module',report.services.loaded);
            return;
        }
        if (list[0] === '--switches') {
            await require('./switches-desktop.cjs').run({page,dir,config,root,probe,sleep,edit,artifact});
            return;
        }
        if (list[0] === '--migration') {
            await require('./migration-desktop.cjs')({app,page,dir,config,probe,sleep,artifact});
            return;
        }
        if (list[0] === '--features') {
            await require('./productivity-desktop.cjs')({page,dir,config,root,probe,sleep,edit,executablePath,report,persist,artifact});
            return;
        }
        if (list[0] === '--providers') {
            await require('./language-projects.cjs')({config,root,probe,sleep,edit,appResources,report,persist});
            return;
        }
        if (list[0] === '--project') { await checkProject(); persist(); return; }
        if (list[0] === '--shard') {
            const index = Number(list[1]);
            const partitions = require('./language-shards.cjs')(report.catalog);
            list.splice(0,list.length,...partitions[index]);
        }
        if (list[0] === '--list') { console.log(Object.keys(ids).sort()); return; }
        for (const id of list.length ? list : Object.keys(ids).sort()) {
            const row = { id, source: sources[id], file: special[id] || id.replace(/\W/g,'') + (ids[id] || '.fixture') };
            report.rows.push(row);
            try {
                fs.writeFileSync(path.join(root,row.file), '\n');
                Object.assign(row,await probe('open',row,45000));
                await expect.poll(()=>page.evaluate(()=>window.chefoEditors.currentEditor?.editor.getControl().getModel()?.getLanguageId()),
                    {timeout:4500}).toBe(id);
                await test(row);
                if (row.saved === false && row.formatEdits > 0) { row.verifySave = 'formatter returned edits but save did not change sample'; }
            } catch (e) {
                row.error = e.message.slice(0,200);
                await page.screenshot({path:artifact+'-error-'+id+'.png'}).catch(()=>{});
            }
            persist();
            console.log(id, row.error || [row.suggestion, row.syntax?.[0]?.[0],row.semantic?.[0]?.[0],row.fixes?.names?.[0],row.formatEdits,row.saved,row.typed,row.pasted].join(' | '));
        }
        report.newGoTools = fs.existsSync(path.join(dir,'gopath/bin')) ? fs.readdirSync(path.join(dir,'gopath/bin')) : [];
        report.active = await probe('status');
        // Formatting or a language service may edit an earlier synthetic
        // document after save. Record this separately from the first write.
        report.lateEdits = await probe('finish',{},30000);
        if(report.lateEdits.length)console.log('Late fixture edits',report.lateEdits);
        persist();
        await expect(page.locator('.lm-TabBar-tab.theia-mod-dirty')).toHaveCount(0,{timeout:15000});
        if (report.rows.some(row => row.error)) { process.exitCode = 1; }
    } finally {
        if (page) { await page.screenshot({path:artifact+'.png',timeout:12000}).catch(()=>{}); }
        console.log('Closing isolated editor');
        const startQuit=Date.now();
        if(page&&!page.isClosed())page.once('close',()=>console.log('Editor window closed after',Date.now()-startQuit,'ms'));
        let busy=false;
        const sample=setInterval(()=>{
            if(busy||app.process().exitCode!==null)return;
            busy=true;
            try {
                const state=require('./installed-tree.cjs')(app.process().pid);
                console.log('Still shutting down',Date.now()-startQuit,'ms',state.processes,'processes',Math.round(state.rssKiB/1024),'MiB');
            }catch{ /* Process may have exited during sampling. */ }
            finally{busy=false;}
        },10000);
        const observe=setTimeout(async()=>{
            if(!page||page.isClosed())return;
            console.log('Shutdown delayed, dirty tabs',await page.locator('.theia-mod-dirty').count().catch(()=>-1));
            await page.screenshot({path:artifact+'-closing.png',timeout:5000}).catch(()=>{});
        },8000);
        let deadline;
        try {
            const quit=async()=>{
                if(process.platform==='darwin')return require('./close-installed.cjs')(app,page);
                if(process.argv.includes('--migration')&&page&&!page.isClosed()){
                    const closed=new Promise(resolve=>app.process().once('exit',resolve));
                    const win=await app.browserWindow(page);
                    await win.evaluate(w=>w.close());
                    const code=await closed;
                    if(code!==0)throw Error('Unexpected process exit after migration');
                }else await app.close();
            };
            await Promise.race([quit(),new Promise((_,reject)=>{
                deadline=setTimeout(()=>{
                    app.process().kill();
                    reject(Error('Isolated editor failed to close'));
                },90000);
            })]);
            console.log('Editor closed after',Date.now()-startQuit,'ms');
        } finally { clearTimeout(deadline); clearTimeout(observe); clearInterval(sample); }
    }
}
// Some language servers inherit test driver pipes. Once the editor has
// explicitly closed, retained pipe listeners must not hang the CI step.
run().then(()=>process.exit(process.exitCode||0),e=>{console.error(e);process.exit(1);});
async function suggestions() {
    return page.evaluate(async () => {
        const control = window.chefoEditors.currentEditor.editor.getControl();
        const model = control.getContribution('editor.contrib.suggestController').model;
        return new Promise(resolve => {
            const sub = model.onDidSuggest(evt => finish(evt.completionModel.items.map(i => i.textLabel)));
            const timer = setTimeout(() => finish([]), 1400);
            function finish(data) {
                sub.dispose();
                clearTimeout(timer);
                model.cancel();
                resolve(data.slice(0, 400));
            }
            control.trigger('keyboard', 'editor.action.triggerSuggest', {});
        });
    });
}
async function test(r) {
    const cases = require('./language-cases.cjs');
    const [prefix, match, invalid, problem, sample, context] = cases[r.id] ||
        ['sam','sample','sample(]','undefined_value','sample(  1,2 )','{'];
    r.specialized = !!cases[r.id];
    const slow = /^(go|java|python|cpp|c|rust|javascript|typescript|lua|html|xml|shellscript|svelte|dockerfile|yaml|toml)$/.test(r.id);
    const time = slow ? 1650 : r.specialized ? 740 : 300;
    await sleep(220);
    r.prefs = await probe('prefs');
    r.pair = (await edit('', 'type', '(')) === '()';
    r.quote = (await edit('', 'type', '"')) === '""';
    r.brace = (await edit('', 'type', '{')) === '{}';
    r.singleQuote = (await edit('', 'type', "'")) === "''";
    const indented = await edit(context,'type','\n',80);
    r.indent = /\n[ \t]+/.test(indented);
    await edit(prefix,null,null,slow ? (r.id === 'java' ? 10500 : 2450) : 150);
    let items = await suggestions();
    if (slow && !items.length) {
        await sleep(1350);
        items = await suggestions();
    }
    r.suggestion = items.find(i=>i?.toLowerCase().includes(match.toLowerCase())) || '';
    r.candidates = items.slice(0,5);
    await edit(invalid,null,null,time);
    r.syntax = await probe('diagnostics');
    await edit(problem,null,null,time);
    r.semantic = await probe('diagnostics');
    try { r.fixes = await probe('actions'); } catch(e) { r.actionsError = e.message; }
    if (r.id === 'javascript' && r.fixes?.names?.some(name => name.includes('with ESLint'))) {
        await page.evaluate(() => {
            const control = window.chefoEditors.currentEditor.editor.getControl();
            control.setPosition({lineNumber:1,column:2});
            control.trigger('keyboard','editor.action.quickFix',{});
        });
        try {
            await page.getByText('Fix no-var with ESLint',{exact:false}).first().click({timeout:2000});
            await sleep(180);
            r.fixed = await edit(null);
        } catch { r.fixError = 'Could not select ESLint action'; }
        await page.keyboard.press('Escape');
    }
    const ch = sample.slice(-1);
    const typed = await edit(sample.slice(0,-1), 'type',ch,slow ? 260 : 115);
    r.typedText = typed;
    r.typed = typed.trim() !== sample.trim() && typed.replace(/\s/g,'') === sample.replace(/\s/g,'');
    await edit('',null,null,90);
    const pasted = await edit(null, 'paste', sample, slow ? 500 : 300);
    r.pasted = pasted.trim() !== sample.trim() && pasted.trim() !== '';
    r.pasteText = pasted;
    await edit(sample,null,null,110);
    try { r.formatEdits = await probe('format'); } catch(e) { r.formatError = e.message; }
    const saveStart=performance.now();
    const saved = await probe('save',{},9000).finally(()=>{
        r.saveMs=Math.round(performance.now()-saveStart);
        if(r.id==='java'||r.saveMs>3500)console.log('Document save',r.id,r.saveMs,'ms');
    });
    r.wroteFile = saved.saved;
    const disk = fs.readFileSync(path.join(root,r.file),'utf8').replace(/\r/g,'');
    r.saved = saved.saved && disk.trim() !== sample.trim() && disk.trim() !== '';
    r.disk = disk;
    if (['typescript','python','javascript','go','css','java'].includes(r.id)) {
        await page.screenshot({path:artifact+'-'+r.id+'.png'});
    }
}
async function checkProject() {
    const file = 'example.js';
    const target = path.join(root,file);
    const raw = 'const sample={text:"Hello",count:42}';
    const settingsFile = path.join(config,'settings.json');
    const change = async prefs => {
        const prev = require('jsonc-parser').parse(fs.readFileSync(settingsFile,'utf8'));
        fs.writeFileSync(settingsFile,JSON.stringify({...prev,...prefs}));
        await sleep(1000);
    };
    fs.writeFileSync(path.join(root,'.prettierrc.json'), JSON.stringify({semi:false,singleQuote:true,tabWidth:3}));
    fs.writeFileSync(target, raw);
    await probe('open',{file,id:'javascript'},30000);
    await sleep(3300);
    const verify = (key, result, detail) => {
        report.checks ||= {};
        report.checks[key] = {pass: !!result, detail};
        console.log(key, !!result, detail);
        if (!result) { process.exitCode = 1; }
        persist();
    };
    await edit(raw + ' ',null,null,150);
    await probe('save');
    const formatted = fs.readFileSync(target,'utf8').trim();
    verify('projectPrettier', formatted.includes("'Hello'") && !formatted.endsWith(';') && formatted.includes(' = '),formatted);
    await change({'editor.formatOnSave':false,'editor.formatOnType':false,'editor.formatOnPaste':false,
        'editor.autoClosingBrackets':'never','editor.autoClosingQuotes':'never','chefo.languages.javascriptLint':false});
    await edit(raw,null,null,240);
    await probe('save');
    verify('disableSave',fs.readFileSync(target,'utf8').trim()===raw,await probe('prefs'));
    verify('disableQuotes',(await edit('','type','"'))==='"');
    verify('disablePairs',(await edit('','type','('))==='(');
    verify('disableType',(await edit(raw.slice(0,-1),'type','}',350))===raw);
    verify('disablePaste',(await edit('','paste',raw,400))===raw);
    await edit('var x = missingVariable;',null,null,900);
    const has = async () => (await probe('diagnostics')).some(([src]) => src === 'ESLint (Chefo)');
    verify('disableLint',!await has());
    await change({'chefo.languages.javascriptLint':true,'editor.formatOnSave':true,
        '[javascript]':{'editor.formatOnSave':false}});
    await edit('var x = absentName;',null,null,900);
    verify('restoreLint',await has());
    await edit(raw,null,null,220);
    await probe('save');
    verify('languageOverride',fs.readFileSync(target,'utf8').trim()===raw,await probe('prefs'));
    fs.writeFileSync(path.join(root,'eslint.config.js'),'module.exports = [];\n');
    await edit('var another = unknownVariable;',null,null,1000);
    verify('projectOwnsESLint',!await has());
    await edit(raw,null,null,100);
    await probe('save');
}
