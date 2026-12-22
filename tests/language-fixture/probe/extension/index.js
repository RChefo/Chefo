// SPDX-License-Identifier: MIT
// Loaded only via THEIA_PLUGINS in a synthetic test workspace. Never distributed.
const v = require('vscode');
const fs = require('node:fs');
const path = require('node:path');
let doc;
const exec = (...args) => v.commands.executeCommand(...args);
const options = { insertSpaces: true, tabSize: 2 };
const diag = () => v.languages.getDiagnostics(doc.uri);
async function probe({ op, file, id, code, apply }) {
    if (op === 'services') {
        // Exercise the installed extension adapters in the actual plugin host.
        const check=require('node:assert/strict');
        const base=process.env.CHEFO_FIXTURE;
        check.equal(process.env.CHEFO_PROFILE_DIR,path.join(base,'config'));
        const from=(name,file)=>require(path.join(v.extensions.getExtension(name).extensionPath,file));
        const count=from('mhutchie.git-graph','out/chefo-count.cjs');
        const history=id==='source'?require('../../../../tools/native/history.cjs'):from('xyz.local-history','out/src/chefo-history.cjs');
        const native=id==='source'?path.resolve(__dirname,'../../../../vendor/native'):undefined;
        const folder=fs.mkdtempSync(path.join(base,'revisions-'));
        const files=[];
        for(let i=0;i<1024;i++){
            const name=path.join(folder,'snapshot-'+i+'.txt');
            fs.writeFileSync(name,'old');
            files.push(name);
        }
        const bytes=Buffer.from('?? test/recipe.ts\r\n M menu.js\n'.repeat(25000));
        const result={sourceAdapter:id==='source'};
        if(!native && history.revisions){
            const query=path.join(folder,'test_'+'[0-9]'.repeat(14)+'.ts');
            const item=path.join(folder,'test_20260102120000.ts');
            check.equal(history.hasRevision(query,folder),false);
            fs.writeFileSync(item,'test');
            check.equal(history.hasRevision(query,folder),true);
            check.deepEqual(await history.revisions(query,folder),[item.split(path.sep).join('/')]);
            fs.renameSync(item,path.join(folder,'preserved.txt'));
            check.deepEqual(await history.revisions(query,folder),[]);
            result.revisions=true;
        }
        for(const mode of ['default','fallback']){
            const git=[],scan=[];
            const keys=['CHEFO_DISABLE_NATIVE_GIT','CHEFO_DISABLE_NATIVE_HISTORY'];
            const previous=keys.map(k=>process.env[k]);
            try {
                if(mode==='fallback')for(const k of keys)process.env[k]='1';
                for(let n=0;n<9;n++){
                    const now=performance.now();
                    const changed=count(bytes);
                    git.push(performance.now()-now);
                    check.equal(changed,50000);
                    const t=performance.now();
                    await history.purge(files,1,native);
                    scan.push(performance.now()-t);
                }
                check.equal(fs.readdirSync(folder).length,result.revisions?1025:1024);
                result[mode]={git,scan};
            } finally {
                keys.forEach((k,i)=>{if(previous[i]===undefined)delete process.env[k];else process.env[k]=previous[i];});
            }
        }
        fs.mkdirSync(path.join(folder,'preserve'));
        const expiryStart=performance.now();
        await history.purge([...files,path.join(folder,'preserve')],Date.now()+60000,native);
        result.purgeMs=performance.now()-expiryStart;
        check.deepEqual(fs.readdirSync(folder).sort(),result.revisions?['preserve','preserved.txt']:['preserve']);
        result.loaded=Object.keys(require.cache).some(file=>path.basename(file)==='chefo_services.node');
        return result;
    }
    if (op === 'isolated') {
        return require('node:os').homedir()===process.env.CHEFO_FIXTURE &&
            process.env.APPDATA===process.env.CHEFO_FIXTURE &&
            process.env.CHEFO_PROFILE_DIR===path.join(process.env.CHEFO_FIXTURE,'config');
    }
    if (op === 'features') {
        const result = {};
        for (const name of ['usernamehw.errorlens','xyz.local-history','streetsidesoftware.code-spell-checker',
            'alefragnani.project-manager','mhutchie.git-graph','ms-vscode.live-server','chefo.profiles']) {
            try {
                const ext = v.extensions.getExtension(name);
                await ext.activate();
                result[name]=ext.isActive;
            } catch (e) { result[name] = String(e); }
        }
        result.trackingLoaded = Object.keys(require.cache).some(key => /vscode-wakatime[\\/]extension[\\/]dist/i.test(key));
        if (id==='switches') {
            const files=Object.keys(require.cache);
            result.entries={};
            for(const name of ['WakaTime.vscode-wakatime','alefragnani.project-manager','mhutchie.git-graph','ms-vscode.live-server']){
                const ext=v.extensions.getExtension(name);
                const main=require(path.join(ext.extensionPath,'package.json')).chefo.main;
                const prefix=path.resolve(ext.extensionPath,main).toLowerCase();
                result.entries[name]=files.some(file=>file.toLowerCase().startsWith(prefix));
            }
        }
        result.profileMatches = process.env.CHEFO_PROFILE_DIR === path.join(process.env.CHEFO_FIXTURE,'config');
        result.user = v.workspace.getConfiguration('chefo').inspect('sync.enabled');
        return result;
    }
    if (op === 'command') {
        const commands = ['git-graph.view','projectManager.saveProject','livePreview.start.internalPreview.atFile',
            'livePreview.end','chefo.sync.publish','chefo.sync.apply','chefo.importVSCode','projectManager.listProjects','local-history.showCurrent'];
        if (!commands.includes(id)) { throw Error('Unexpected test command'); }
        await exec(id,...(file ? [v.Uri.file(path.join(process.env.CHEFO_FIXTURE,'Sample',file))] : []));
        return true;
    }
    if (op === 'open') {
        const uri = v.Uri.file(path.join(process.env.CHEFO_FIXTURE, 'Sample', file));
        doc = await v.workspace.openTextDocument(uri);
        const detected = doc.languageId;
        await v.window.showTextDocument(doc, { preview: false, preserveFocus: false });
        if (doc.languageId !== id) { doc = await v.languages.setTextDocumentLanguage(doc, id); }
        await v.window.showTextDocument(doc, { preview: false, preserveFocus: false });
        return { detected, actual: doc.languageId };
    }
    if (op === 'status') {
        return v.extensions.all.filter(e => e.isActive).map(e => e.id);
    }
    if (op === 'finish') {
        const root = path.join(process.env.CHEFO_FIXTURE,'Sample');
        const late = [];
        for(const item of v.workspace.textDocuments){
            if(!item.isDirty || item.uri.scheme!=='file' || path.relative(root,path.dirname(item.uri.fsPath)))continue;
            late.push(path.basename(item.uri.fsPath));
            if(!await item.save())throw Error('Failed to save a late edit');
        }
        return late;
    }
    if (op === 'editorFontSize') {
        return v.workspace.getConfiguration('editor').get('fontSize');
    }
    if (op === 'prefs') {
        const config = v.workspace.getConfiguration('editor', { languageId: doc.languageId, uri: doc.uri });
        return ['formatOnSave','formatOnPaste','formatOnType','defaultFormatter','autoIndent','autoClosingQuotes'].map(k => config.get(k));
    }
    const end = doc.positionAt(doc.getText().length);
    if (op === 'completion') {
        const item = await exec('vscode.executeCompletionItemProvider', doc.uri, end);
        return item?.items?.slice(0, 300).map(i => typeof i.label === 'string' ? i.label : i.label.label) || [];
    }
    if (op === 'diagnostics') {
        return diag().map(d => [d.source, d.message.slice(0, 110), d.range.start.line]).slice(0, 12);
    }
    if (op === 'actions') {
        const range = diag()[0]?.range || new v.Range(new v.Position(0, 0), end);
        const actions = await exec('vscode.executeCodeActionProvider', doc.uri, range, 'quickfix', 5) || [];
        const result = { names: actions.map(a => a.title).slice(0, 6) };
        return result;
    }
    if (op === 'format') {
        const edits = await exec('vscode.executeFormatDocumentProvider', doc.uri, options);
        return edits?.length || 0;
    }
    if (op === 'save') {
        const saved = await doc.save();
        return { saved, text: doc.getText() };
    }
    throw Error(op);
}
exports.activate = context => {
    const dir = process.env.CHEFO_FIXTURE;
    if (!dir || !fs.existsSync(path.join(dir, '.fixture'))) { return; }
    const request = path.join(dir, 'request.json');
    fs.writeFileSync(path.join(dir, 'ready'), '1');
    const interval = setInterval(async () => {
        if (!fs.existsSync(request)) { return; }
        const req = JSON.parse(fs.readFileSync(request));
        fs.unlinkSync(request);
        let answer;
        try { answer = { result: await probe(req) }; } catch (e) { answer = { error: e.message }; }
        const reply = path.join(dir, req.serial + '.json');
        fs.writeFileSync(reply + '.tmp', JSON.stringify(answer));
        fs.renameSync(reply + '.tmp', reply);
    }, 15);
    context.subscriptions.push({ dispose: () => clearInterval(interval) });
};
