// SPDX-License-Identifier: MIT
const { test } = require('node:test');
const { strict: assert } = require('node:assert');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function harness(platform) {
    const source=fs.readFileSync('theia-extensions/updater/src/electron-main/update/theia-updater-impl.ts','utf8');
    const script=ts.transpileModule(source,{compilerOptions:{
        target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true,experimentalDecorators:true
    }}).outputText;
    const events=[];
    const timers=new Map();
    const autoUpdater=Object.assign(new EventEmitter(),{
        checkForUpdates:async()=>events.push('check'),
        setFeedURL:feed=>events.push(feed.owner+'/'+feed.repo),
        downloadUpdate:async()=>events.push('download'),
        quitAndInstall:()=>events.push('install')
    });
    const imports={
        'electron-updater':{autoUpdater},
        'electron-log':{transports:{file:{}},info(){},error:e=>assert.fail(e)},
        '@theia/core/shared/inversify':{injectable:()=>target=>target},
        'builder-util-runtime':{CancellationToken:class {}}
    };
    const out={};
    vm.runInNewContext(script,{
        exports:out,process:{platform},require:key=>imports[key],
        setInterval:(run,delay)=>{timers.set(run,delay);return run;},
        clearInterval:key=>timers.delete(key)
    });
    const controller=new out.TheiaUpdaterImpl();
    controller.setClient({updateAvailable:()=>events.push('prompt'),notifyReadyToInstall:()=>events.push('ready')});
    return {controller,autoUpdater,timers,events};
}
const defaults={checkForUpdates:false,checkInterval:60,autoInstall:true,channel:'stable'};
test('Updater stays offline by default, schedules opt-in Windows downloads and stops when disabled',()=>{
    const {controller,autoUpdater,timers,events}=harness('win32');
    controller.setUpdaterSettings(defaults);
    assert.equal(timers.size,0);
    assert.deepEqual(events,[]);
    controller.setUpdaterSettings({...defaults,checkForUpdates:true,checkInterval:15,channel:'preview'});
    assert.equal(autoUpdater.allowPrerelease,true);
    assert.equal(autoUpdater.autoDownload,false);
    assert.equal(autoUpdater.autoInstallOnAppQuit,true);
    assert.deepEqual([...timers.values()],[900000]);
    assert.deepEqual(events,['RChefo/Chefo','check']);
    autoUpdater.emit('update-available',{version:'2.0.0'});
    assert.equal(events.at(-1),'download');
    autoUpdater.emit('update-downloaded');
    assert.equal(events.at(-1),'ready');
    controller.onRestartToUpdateRequested();
    assert.equal(events.at(-1),'install');
    controller.setUpdaterSettings(defaults);
    assert.equal(timers.size,0);
});
test('Manual Windows checks and Mac updates always prompt, and changing the interval replaces the timer',()=>{
    for (const platform of ['win32','darwin']) {
        const {controller,autoUpdater,timers,events}=harness(platform);
        controller.checkForUpdates();
        autoUpdater.emit('update-available',{version:'2.0.0'});
        assert.equal(events.at(-1),'prompt');
        controller.setUpdaterSettings({...defaults,checkForUpdates:true,autoInstall:platform==='darwin'});
        controller.setUpdaterSettings({...defaults,checkForUpdates:true,autoInstall:platform==='darwin',checkInterval:5});
        assert.deepEqual([...timers.values()],[300000]);
        autoUpdater.emit('update-available',{version:'2.0.0'});
        assert.equal(events.at(-1),'prompt');
        assert.ok(!events.includes('download'));
        controller.onStop();
        assert.equal(timers.size,0);
    }
});
