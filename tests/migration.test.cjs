// SPDX-License-Identifier: MIT
// Exercise the profile commands using fixture directories and a scripted consent dialog.
const { test }=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const vm=require('node:vm');
const { createRequire }=require('node:module');

test('VS Code migration reviews selected settings and extension IDs and keeps secrets out of subsequent exports',async t=>{
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'chefo-migrate-'));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
    const home=path.join(dir,'config');
    const source=path.join(dir,'Code/User');
    const extensions=path.join(dir,'.vscode/extensions');
    const folder=path.join(dir,'shared');
    for (const target of [source,extensions,home]) fs.mkdirSync(target,{recursive:true});
    const settings='{// local VS Code file\n"editor.fontSize":17,"workbench.colorTheme":"Theme","service.token":"secret",}';
    fs.writeFileSync(path.join(source,'settings.json'),settings);
    fs.writeFileSync(path.join(source,'keybindings.json'),JSON.stringify([{key:'ctrl+o',command:'file.open'}]));
    fs.writeFileSync(path.join(extensions,'extensions.json'),JSON.stringify([{identifier:{id:'demo.Theme'}},{identifier:{id:'demo.ignored'}}]));
    fs.writeFileSync(path.join(home,'settings.json'),'{"editor.fontSize":14}');
    const commands={},installed=[],messages=[];
    const prefs={'sync.enabled':true,'sync.folder':folder,'migration.enabled':false};
    let picks=0;
    const vscode={
        Uri:{file:fsPath=>({fsPath})},
        commands:{
            registerCommand:(name,fn)=>{commands[name]=fn;},
            executeCommand:async (cmd,id)=>{installed.push([cmd,id]);}
        },
        workspace:{getConfiguration:()=>({inspect:key=>({globalValue:prefs[key]})})},
        extensions:{getExtension:()=>undefined,all:[
            {id:'demo.Theme',packageJSON:{},extensionPath:path.join(home,'deployedPlugins/theme/extension')},
            {id:'demo.Builtin',packageJSON:{},extensionPath:path.join(dir,'app/plugins/server')}
        ]},
        window:{
            showOpenDialog:async()=>{picks++;return [{fsPath:source}];},
            showInformationMessage:async (message,_,...buttons)=>{messages.push(message);return buttons.at(-1);},
            showQuickPick:async items=>items.filter(i=>i.label!=='demo.ignored'),
            showErrorMessage:e=>assert.fail(e)
        }
    };
    const entry=path.resolve('tools/profiles/index.js');
    const extension={};
    const imported=createRequire(entry);
    vm.runInNewContext(fs.readFileSync(entry,'utf8'),{
        exports:extension,process:{platform:'win32',env:{APPDATA:dir,CHEFO_PROFILE_DIR:home}},
        require:key=>key==='vscode'?vscode:key==='node:os'?{homedir:()=>dir}:imported(key)
    });
    extension.activate({subscriptions:[]});
    await commands['chefo.importVSCode']();
    assert.equal(picks,0);
    prefs['migration.enabled']=true;
    await commands['chefo.importVSCode']();
    assert.equal(picks,1);
    assert.deepEqual(installed,[['workbench.extensions.installExtension','demo.theme']]);
    assert.equal(fs.readFileSync(path.join(source,'settings.json'),'utf8'),settings);
    await commands['chefo.sync.publish']();
    const data=JSON.parse(fs.readFileSync(path.join(folder,'chefo-profile.json')));
    assert.deepEqual(data.extensions,['demo.theme']);
    assert.deepEqual(data.settings,{'editor.fontSize':17,'workbench.colorTheme':'Theme'});
    assert.deepEqual(data.shortcuts,[{keybinding:'ctrl+o',command:'file.open'}]);
    assert.ok(!JSON.stringify(messages).includes('secret'));
});
