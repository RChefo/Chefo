// SPDX-License-Identifier: MIT
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { createHash } = require('node:crypto');
const { profile, read, write, plan, commit } = require('../tools/profiles/transfer');
const all={settings:true,themes:true,extensions:true,shortcuts:true};
const sample={
    settings:{'editor.fontSize':16,'workbench.iconTheme':'material-icon-theme','[typescript]':{'editor.formatOnSave':false,'private.key':'skip'},
        'chefo.features.wakatime':true,'chefo.sync.enabled':true,'updates.checkForUpdates':true,'git.path':'local','api.secret':'skip'},
    shortcuts:[{command:'file.close',key:'ctrl+w',when:'editorTextFocus'},{command:'run',args:'skip',key:'alt+v'}],
    extensions:['a.b','A.B','https://example.invalid/file.vsix','../folder']
};
test('Profile filters opt-ins, arbitrary extension paths, unknown settings and command arguments',()=>{
    const data=profile(sample,all);
    assert.deepEqual(data.extensions,['a.b']);
    assert.deepEqual(data.shortcuts,[{command:'file.close',keybinding:'ctrl+w',when:'editorTextFocus'}]);
    assert.deepEqual(data.settings,{'editor.fontSize':16,'workbench.iconTheme':'material-icon-theme','[typescript]':{'editor.formatOnSave':false}});
    assert.deepEqual(profile(sample,{themes:true}),{version:1,settings:{'workbench.iconTheme':'material-icon-theme'},extensions:[],shortcuts:[]});
    assert.deepEqual(profile(sample,{extensions:true}).settings,{});
    assert.deepEqual(profile(sample,{settings:true}).shortcuts,[]);
    assert.equal(profile(sample,{settings:true}).settings['workbench.iconTheme'],undefined);
});
test('Theia profile merge keeps comments and unrelated values, backs up, detects conflicting writes',async t=>{
    const dir=fs.mkdtempSync(path.join(tmpdir(),'chefo-profile-'));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
    const file=path.join(dir,'settings.json'), keys=path.join(dir,'keymaps.json');
    const before='{\n// user comment\n"editor.fontSize": 20,\n"other":true,\n}';
    fs.writeFileSync(file,before);
    const data=profile(sample,all);
    const backup=await commit(dir,await plan(dir,data,false));
    const result=await read(file);
    assert.match(result.raw,/user comment/);
    assert.equal(result.value.other,true);
    assert.equal(result.value['editor.fontSize'],20);
    assert.deepEqual((await read(keys)).value,data.shortcuts);
    assert.equal(fs.readFileSync(path.join(backup,'settings.json'),'utf8'),before);
    await commit(dir,await plan(dir,data,true));
    assert.equal((await read(file)).value['editor.fontSize'],16);
    assert.equal((await read(keys)).value.length,1);
    await assert.rejects(write(file,'{}',before),/changed/);
    fs.writeFileSync(file,'{');
    await assert.rejects(plan(dir,data,false),/Invalid JSON/);
});
test('VSIX pins, tracking gate and GPL source archives match the packaged dependencies',()=>{
    for(const [id,pin] of Object.entries(require('../configs/productivity.json'))){
        const ext=require('../vendor/productivity/'+id+'/extension/package.json');
        const sha=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
        assert.equal(ext.version,pin.version);
        assert.equal(sha('vendor/feature-cache/'+id+'.vsix'),pin.sha256);
        if(pin.source) assert.equal(sha('vendor/sources/'+id+'-'+pin.version+'.tar.gz'),pin.source.sha256);
        if(id==='mhutchie.git-graph') {
            assert.equal(ext.scripts['vscode:uninstall'],undefined);
            assert.doesNotMatch(fs.readFileSync('vendor/productivity/'+id+'/extension/out/extension.js','utf8'),/\.onStartUp\(/);
        }
        if(id.startsWith('WakaTime.')){
            assert.equal(ext.chefo.enabled,false);
            assert.equal(ext.main,'./chefo-activation.cjs');
            assert.equal(ext.contributes.configuration.at(-1).properties['chefo.features.wakatime'].default,false);
        }
    }
    const opts=require('../tools/profiles/package.json').contributes.configuration.properties;
    assert.equal(opts['chefo.sync.enabled'].default,false);
});
test('Startup illustration is transparent and contains no splash typography or ornament pattern',()=>{
    const svg=fs.readFileSync('applications/electron/resources/splash.svg','utf8');
    assert.doesNotMatch(svg,/<text|<pattern|CHEFO|url\(#dots\)/i);
    const {Resvg}=require('@resvg/resvg-js');
    const {pixels,width,height}=new Resvg(svg).render();
    assert.equal(width,360);
    assert.equal(height,200);
    for (const i of [0,width-1,(height-1)*width,width*height-1]) assert.equal(pixels[i*4+3],0);
    assert.ok(pixels.some((v,i)=>i%4===3 && v===255));
});

test('Profile transfer requires exact option names and a consistent review of both destination files',async t=>{
    const settings={'editor.minimap.enabled':true,'editor.minimapXenabled':'skip','breadcrumbsXenabled':true,'cSpellXenabled':true};
    assert.deepEqual(profile({settings},all).settings,{'editor.minimap.enabled':true});
    const dir=fs.mkdtempSync(path.join(tmpdir(),'chefo-profile-review-'));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
    const file=path.join(dir,'settings.json'),keys=path.join(dir,'keymaps.json');
    fs.writeFileSync(file,'{}');
    fs.writeFileSync(keys,'[]');
    const proposed=await plan(dir,profile(sample,all),true);
    fs.writeFileSync(keys,'[{"command":"changed"}]');
    await assert.rejects(commit(dir,proposed),/changed during review/);
    assert.equal(fs.readFileSync(file,'utf8'),'{}');
    assert.equal(fs.readFileSync(keys,'utf8'),'[{"command":"changed"}]');
});
