// SPDX-License-Identifier: MIT
const { test }=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('A workspace cannot enable the WakaTime client and disabling it disposes the session',async()=>{
    const manifest=require('../vendor/productivity/WakaTime.vscode-wakatime/extension/package.json');
    const profile={defaultValue:false,workspaceValue:true,workspaceFolderValue:true};
    const events=[];
    let listener;
    const exports={};
    const editor={
        workspace:{
            getConfiguration:section=>({inspect:name=>{
                assert.equal(section+'.'+name,'chefo.features.wakatime');
                return profile;
            }}),
            onDidChangeConfiguration:fn=>{listener=fn;return {dispose(){}};}
        },
        window:{showErrorMessage:e=>assert.fail(e)}
    };
    const client={
        activate:context=>{
            events.push('start');
            context.subscriptions.push({dispose:()=>events.push('dispose')});
        },
        deactivate:()=>events.push('stop')
    };
    const options=manifest.chefo;
    vm.runInNewContext(fs.readFileSync('tools/profiles/activation.cjs','utf8'),{
        exports,require:name=>{
            if(name==='vscode') return editor;
            if(name==='./package.json') return manifest;
            assert.equal(name,options.main);
            events.push('load');
            return client;
        }
    });
    await exports.activate({subscriptions:[]});
    const change=async value=>{
        profile.globalValue=value;
        listener({affectsConfiguration:key=>key==='chefo.features.wakatime'});
        await new Promise(resolve=>setImmediate(resolve));
    };
    await change('true');
    await change(false);
    assert.deepEqual(events,[]);
    await change(true);
    await change(true);
    assert.deepEqual(events,['load','start']);
    await change(false);
    assert.deepEqual(events,['load','start','stop','dispose']);
    await exports.deactivate();
    assert.equal(events.length,4);
});
