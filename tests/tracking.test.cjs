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

test('a failed activation releases its listeners and a queued enable cannot outlive shutdown',async()=>{
    const exports={},events=[];
    let listener,first=true;
    const editor={
        workspace:{getConfiguration:()=>({inspect:()=>({globalValue:true})}),
            onDidChangeConfiguration:fn=>{listener=fn;return {dispose(){}};}},
        window:{showErrorMessage:()=>{}}
    };
    const client={async activate(ctx){
        events.push('start');
        ctx.subscriptions.push({dispose:()=>events.push('disposed')});
        if(first){first=false;throw Error('initialization failed');}
    },deactivate:()=>events.push('stop')};
    vm.runInNewContext(fs.readFileSync('tools/profiles/activation.cjs','utf8'),{exports,require:id=>
        id==='vscode'?editor:id==='./package.json'?{chefo:{feature:'wakatime',main:'test'}}:client});
    await assert.rejects(exports.activate({subscriptions:[]}),/initialization failed/);
    assert.deepEqual(events,['start','stop','disposed']);
    const change=()=>listener({affectsConfiguration:()=>true});
    change();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(events.at(-1),'start');
    change();
    await exports.deactivate();
    assert.deepEqual(events,['start','stop','disposed','start','stop','disposed']);
});
