// SPDX-License-Identifier: MIT
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const json=require('jsonc-parser');
exports.initial={
    'chefo.features.projects':false,'chefo.features.livePreview':false,'chefo.features.gitGraph':false,
    'local-history.enabled':0,'cSpell.enabled':false,'errorLens.enabled':false
};
exports.run=async ({page,dir,config,root,probe,sleep,edit,artifact})=>{
    const settings=path.join(config,'settings.json');
    const history=path.join(dir,'history');
    const files=()=>fs.existsSync(history)?fs.readdirSync(history,{recursive:true}).filter(f=>f.endsWith('.ts')):[];
    const change=async fields=>{
        fs.writeFileSync(settings,JSON.stringify({...json.parse(fs.readFileSync(settings,'utf8')),...fields}));
        await sleep(1400);
    };
    const file=path.join(root,'changes.ts');
    fs.writeFileSync(file,'const before = 1;\n');
    await probe('open',{file:'changes.ts',id:'typescript'},30000);
    const result=await probe('features',{id:'switches'},30000);
    console.log('Loaded upstream entries',result.entries);
    assert.equal(Object.values(result.entries).length,4);
    assert.ok(Object.values(result.entries).every(x=>x===false));
    const input='// mispellledwordd\nconst count: number = "wrong";';
    const check=async expect=>{
        await edit(input,null,null,3200);
        const diagnostics=await probe('diagnostics');
        console.log('Expected inline and spelling',expect,diagnostics);
        assert.ok(diagnostics.some(([id])=>id==='ts'));
        assert.equal(diagnostics.some(([id])=>id==='cSpell'),expect);
        await page.screenshot({path:artifact+'-'+expect+'.png'});
        await probe('save');
        await sleep(750);
    };
    await check(false);
    assert.equal(files().length,0);
    await change({'local-history.enabled':1,'cSpell.enabled':true,'errorLens.enabled':true});
    await edit('const restored = 42;',null,null,650);
    await probe('save');
    await sleep(1750);
    await check(true);
    const snapshot=files().find(f=>fs.readFileSync(path.join(history,f),'utf8').includes('restored'));
    assert.ok(snapshot,'Previous version found in the configured history directory');
    await edit(fs.readFileSync(path.join(history,snapshot),'utf8'),null,null,500);
    await probe('save');
    assert.equal(fs.readFileSync(file,'utf8').trim(),'const restored = 42;');
    console.log('PASS recovered the previous version from history through the editor');
};
