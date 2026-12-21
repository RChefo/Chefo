// SPDX-License-Identifier: MIT
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import tools from '../configs/productivity.json' with {type:'json'};

import { nativeTools, adaptTools } from './native.mjs';
nativeTools();
const root = 'vendor/productivity';
const cache = 'vendor/feature-cache';
fs.mkdirSync(cache,{recursive:true});
fs.mkdirSync(root,{recursive:true});
async function acquire(name, pin) {
    const dest = path.join(cache,name);
    if (!fs.existsSync(dest)) {
        const res = await fetch(pin.url);
        if (!res.ok) { throw Error(name+' '+res.status); }
        fs.writeFileSync(dest,Buffer.from(await res.arrayBuffer()));
    }
    if (createHash('sha256').update(fs.readFileSync(dest)).digest('hex') !== pin.sha256) {
        throw Error('Unexpected checksum for '+name);
    }
    return dest;
}
const gates = {
    'WakaTime.vscode-wakatime': ['wakatime',false,'Send coding activity to WakaTime using your WakaTime account. The upstream extension can download its CLI on activation.'],
    'alefragnani.project-manager': ['projects',true,'Enable Project Manager commands and views. Reload after changing.'],
    'mhutchie.git-graph': ['gitGraph',true,'Enable local commit graphs and inspection. Reload after changing.'],
    'ms-vscode.live-server': ['livePreview',true,'Enable Live Preview commands. Reload after changing.']
};
for (const [id,pin] of Object.entries(tools)) {
    const file = await acquire(id+'.vsix',pin);
    const dest = path.join(root,id);
    fs.mkdirSync(dest,{recursive:true});
    execFileSync('tar',['-xf',file,'-C',dest]);
    const dir = path.join(dest,'extension');
    const manifest = path.join(dir,'package.json');
    const pkg = JSON.parse(fs.readFileSync(manifest));
    if ((pkg.publisher+'.'+pkg.name).toLowerCase() !== id.toLowerCase() || pkg.version !== pin.version) {
        throw Error('Unexpected VSIX identity for '+id);
    }
    if (pin.source) {
        const archive = await acquire(id+'-source.tar.gz',pin.source);
        fs.mkdirSync('vendor/sources',{recursive:true});
        fs.copyFileSync(archive,'vendor/sources/'+id+'-'+pin.version+'.tar.gz');
    }
    adaptTools(id,dir);
    if (gates[id]) {
        const [feature,enabled,description] = gates[id];
        const key = 'chefo.features.'+feature;
        if (pkg.l10n && !fs.existsSync(path.resolve(dir,pkg.l10n))) { delete pkg.l10n; }
        pkg.chefo = { main:pkg.main, feature, enabled };
        pkg.main = './chefo-activation.cjs';
        pkg.contributes.configuration = [pkg.contributes.configuration || []].flat();
        pkg.contributes.configuration.push({title:'Chefo',properties:{
            [key]:{type:'boolean',scope:'application',default:enabled,description}
        }});
        if (feature === 'wakatime') { pkg.activationEvents = ['onStartupFinished']; }
        if (feature === 'gitGraph') {
            // This pinned release reports installation events independently of editor telemetry.
            // Remove both hooks, keeping all repository and review commands.
            const entry = path.join(dir,'out/extension.js');
            const source = fs.readFileSync(entry,'utf8');
            const hook = 'startup_1.onStartUp(context).catch(() => { });';
            if (!source.includes(hook)) { throw Error('Review Git Graph lifecycle changes before packaging'); }
            fs.writeFileSync(entry,source.replace(hook,'// Installation reporting omitted by Chefo.'));
            delete pkg.scripts['vscode:uninstall'];
            pkg.activationEvents = pkg.contributes.commands.map(c=>'onCommand:'+c.command);
        }
        fs.copyFileSync('tools/profiles/activation.cjs',path.join(dir,'chefo-activation.cjs'));
        fs.writeFileSync(manifest,JSON.stringify(pkg,null,2));
    }
    console.log('Verified',id,pkg.version);
}
const dest = path.join(root,'chefo.profiles');
fs.mkdirSync(path.join(dest,'extension'),{recursive:true});
fs.copyFileSync('tools/profiles/extension.vsixmanifest',path.join(dest,'extension.vsixmanifest'));
for (const file of ['package.json','index.js','transfer.js']) {
    fs.copyFileSync('tools/profiles/'+file,path.join(dest,'extension',file));
}
fs.cpSync('node_modules/jsonc-parser',path.join(dest,'extension/node_modules/jsonc-parser'),{recursive:true});
