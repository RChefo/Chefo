// SPDX-License-Identifier: MIT
const v=require('vscode');
const path=require('node:path');
const os=require('node:os');
const fs=require('node:fs/promises');
const transfer=require('./transfer');
const home=process.env.CHEFO_PROFILE_DIR || process.env.THEIA_CONFIG_DIR || path.join(os.homedir(),'.chefo');
const pref=(key,fallback)=>v.workspace.getConfiguration('chefo').inspect(key)?.globalValue ?? fallback;
const file=dir=>path.join(dir,'chefo-profile.json');
const choose=(message,...options)=>v.window.showInformationMessage(message,{modal:true},...options);
const installed=id=>v.extensions.getExtension(id);
async function vscodeProfile() {
    const root=process.platform==='darwin'?path.join(os.homedir(),'Library/Application Support'):process.env.APPDATA;
    const def=path.join(root || path.join(os.homedir(),'.config'),'Code','User');
    const pick=await v.window.showOpenDialog({canSelectFolders:true,canSelectFiles:false,canSelectMany:false,
        defaultUri:v.Uri.file(def),openLabel:'Import VS Code User folder'});
    if (!pick?.length) { return; }
    const dir=pick[0].fsPath;
    const settings=(await transfer.read(path.join(dir,'settings.json'),{})).value;
    const shortcuts=(await transfer.read(path.join(dir,'keybindings.json'),[])).value;
    const installed=(await transfer.read(path.join(os.homedir(),'.vscode/extensions/extensions.json'),[])).value;
    return {settings,shortcuts,extensions:installed.map(x=>x.identifier?.id)};
}
async function run(command) {
    const migration=command==='chefo.importVSCode';
    if (migration && !pref('migration.enabled',true)) { return v.window.showInformationMessage('Import is disabled in Chefo settings.'); }
    const folder=pref('sync.folder','');
    if (!migration && (!pref('sync.enabled',false) || !path.isAbsolute(folder))) {
        return v.window.showInformationMessage('Enable Chefo Sync and set an absolute shared folder in user settings first.');
    }
    const opts=Object.fromEntries(['settings','themes','shortcuts','extensions'].map(k=>[k,migration||pref('sync.'+k,true)]));
    if(command==='chefo.sync.publish') {
        const entries=v.extensions.all.filter(e=>!e.packageJSON.isBuiltin && e.extensionPath &&
            ['deployedPlugins','extensions','plugins'].includes(path.relative(home,e.extensionPath).split(path.sep)[0]));
        const p=transfer.profile({settings:(await transfer.read(path.join(home,'settings.json'),{})).value,
            shortcuts:(await transfer.read(path.join(home,'keymaps.json'),[])).value,extensions:entries.map(e=>e.id)},opts);
        const previous=await transfer.read(file(folder),{});
        const summary=Object.keys(p.settings).length+' preferences, '+p.shortcuts.length+' shortcuts and '+p.extensions.length+' extension IDs';
        if(await choose('Publish '+summary+' to '+file(folder)+'? This replaces the shared snapshot.','Publish')!=='Publish') { return; }
        await fs.mkdir(folder,{recursive:true});
        await transfer.write(file(folder),JSON.stringify(p,null,2),previous.raw);
        return void v.window.showInformationMessage('Published '+summary+'.');
    }
    const raw=migration?await vscodeProfile():(await transfer.read(file(folder))).value;
    if(!raw) { return; }
    if(!migration && raw.version!==1) { throw Error('Unsupported sync format.'); }
    const incoming=transfer.profile(raw,opts);
    const review=[
        ...Object.keys(incoming.settings).map(k=>({label:k,description:JSON.stringify(incoming.settings[k]).slice(0,100),picked:true,kindName:'settings',key:k})),
        ...incoming.shortcuts.map(k=>({label:k.command,description:k.keybinding+' '+(k.when||''),kindName:'shortcuts',key:k})),
        ...incoming.extensions.filter(id=>!installed(id)).map(id=>({label:id,description:'Install from Open VSX',kindName:'extensions',key:id}))
    ];
    if(!review.length) { return v.window.showInformationMessage('No eligible settings or missing extensions found.'); }
    const selected=await v.window.showQuickPick(review,{canPickMany:true,placeHolder:'Review preferences, shortcuts and extensions to install. Only select trusted items.'});
    if(!selected?.length) { return; }
    const next={settings:{},extensions:[],shortcuts:[]};
    for(const item of selected) {
        if(item.kindName==='settings') { next.settings[item.key]=incoming.settings[item.key]; }
        else { next[item.kindName].push(item.key); }
    }
    const action=await choose('Apply '+selected.length+' selections? Existing files will be backed up. Extension installs can run third-party code.','Keep local conflicts','Use selected values');
    if(!action) { return; }
    const changes=await transfer.plan(home,next,action==='Use selected values');
    const failed=[];
    for(const id of next.extensions) {
        try { await v.commands.executeCommand('workbench.extensions.installExtension',id); } catch { failed.push(id); }
    }
    const backup=changes.length?await transfer.commit(home,changes):undefined;
    const summary=changes.length+' profile files updated.'+(backup?' Backup in '+backup:'');
    if(failed.length) { return v.window.showWarningMessage(summary+' Unavailable extensions: '+failed.join(', ')); }
    return void v.window.showInformationMessage(summary);
}
exports.activate=context=>{
    for(const {command} of require('./package.json').contributes.commands) {
        context.subscriptions.push(v.commands.registerCommand(command,()=>run(command).catch(e=>v.window.showErrorMessage(e.message))));
    }
};
