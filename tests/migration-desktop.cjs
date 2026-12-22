// SPDX-License-Identifier: MIT
// Supply a synthetic directory through Electron's native folder chooser. Exercise the real plugin and review UI.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const json=require('jsonc-parser');
module.exports=async ({app,page,dir,config,probe,sleep,artifact})=>{
    assert.equal(await probe('isolated'),true,'Only use a synthetic home and settings directory');
    const source=path.join(dir,process.platform==='darwin'?'Library/Application Support/Code/User':'Code/User');
    const extensions=path.join(dir,'.vscode/extensions');
    fs.mkdirSync(source,{recursive:true});
    fs.mkdirSync(extensions,{recursive:true});
    const settings='{// VS Code user profile\n"editor.fontSize":19,"workbench.iconTheme":"material-icon-theme","private.setting":"skip-this",}';
    fs.writeFileSync(path.join(source,'settings.json'),settings);
    fs.writeFileSync(path.join(source,'keybindings.json'),JSON.stringify([{command:'file.open',key:'ctrl+alt+o'}]));
    fs.writeFileSync(path.join(extensions,'extensions.json'),JSON.stringify([{identifier:{id:'sample.demo'}}]));
    await app.evaluate(({dialog},folder)=>{
        const {showOpenDialog,showOpenDialogSync}=dialog;
        globalThis.restoreFixtureDialog=()=>{
            Object.assign(dialog,{showOpenDialog,showOpenDialogSync});
            delete globalThis.restoreFixtureDialog;
        };
        dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]});
        dialog.showOpenDialogSync=()=>[folder];
    },source);
    const pending=probe('command',{id:'chefo.importVSCode'},30000).catch(e=>e);
    const items=page.locator('.quick-input-widget:visible');
    await items.first().waitFor({timeout:7000});
    await sleep(350);
    console.log((await items.first().innerText()).slice(0,260));
    await page.screenshot({path:artifact+'-review.png'});
    const text=await items.first().innerText();
    assert.doesNotMatch(text,/skip-this|private.setting/);
    assert.match(text,/sample.demo/);
    for(const label of ['editor.fontSize','workbench.iconTheme','file.open']){
        const row=items.locator('.monaco-list-row').filter({hasText:label}).first();
        const check=row.locator('.monaco-checkbox').first();
        if(await check.getAttribute('aria-checked')!=='true') await check.click({timeout:2500});
    }
    await items.getByText('OK',{exact:true}).click();
    const use=page.getByText('Use selected values',{exact:true}).last();
    await use.waitFor({timeout:3000});
    assert.match(await page.locator('body').innerText(),/Apply 3 selections/);
    await use.click();
    assert.equal(await pending,true);
    await app.evaluate(()=>globalThis.restoreFixtureDialog());
    const current=json.parse(fs.readFileSync(path.join(config,'settings.json'),'utf8'));
    assert.equal(current['editor.fontSize'],19);
    assert.equal(current['workbench.iconTheme'],'material-icon-theme');
    assert.equal(current['private.setting'],undefined);
    assert.equal(json.parse(fs.readFileSync(path.join(config,'keymaps.json'),'utf8'))[0].keybinding,'ctrl+alt+o');
    assert.equal(fs.readFileSync(path.join(source,'settings.json'),'utf8'),settings);
    assert.ok(fs.readdirSync(path.join(config,'profile-backups')).length);
    const start=Date.now();
    while(await probe('editorFontSize')!==19){
        if(Date.now()-start>20000)throw Error('Imported editor preferences did not become active');
        await sleep(200);
    }
    console.log('PASS migration, excluded settings, backup, source preserved and extension selection');
};
