// SPDX-License-Identifier: MIT
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { buildFilter, wasm } from '../applications/electron/search-build.mjs';

export function nativeTools() {
    buildFilter();
    fs.mkdirSync('vendor/native',{recursive:true});
    execFileSync('rustc',['--edition=2021','-O','rust/maintenance/main.rs','-o',
        'vendor/native/chefo-helper'+(process.platform==='win32'?'.exe':'')],{stdio:'inherit'});
}

export function adaptTools(id,dir) {
    if (id === 'xyz.local-history') {
        const file = path.join(dir,'out/src/history.controller.js');
        const before = fs.readFileSync(file,'utf8');
        const after = before.replace(/    purge\(document, settings, pattern\) \{[\s\S]*?\n    \}/,
            "    purge(document, settings, pattern) { require('./chefo-history.cjs').schedule(this,settings,pattern); }")
            .replace(/            let buffer;\s+buffer = fs.readFileSync\(source\);[\s\S]*?fs.writeFileSync\(target, buffer\);\s+return true;/,
                "            return require('./chefo-history.cjs').copy(source,target,timeout);");
        if (!after.includes('.schedule(this,') || !after.includes('.copy(source,target,')) { throw Error('Review Local History adapter'); }
        fs.copyFileSync('tools/native/history.cjs',path.join(dir,'out/src/chefo-history.cjs'));
        fs.writeFileSync(file,after);
    }
    if (id === 'mhutchie.git-graph') {
        const file = path.join(dir,'out/dataSource.js');
        const body = fs.readFileSync(file,'utf8');
        const updated = body.replace(/getUncommittedChanges\(repo\) \{\s+return this\.spawnGit\((\['status', [^\n]+?\]), repo,[\s\S]*?\n    \}/,
            "getUncommittedChanges(repo) { return this._spawnGit($1, repo, require('./chefo-count.cjs')); }");
        if (body===updated) { throw Error('Review Git Graph count adapter'); }
        fs.writeFileSync(file,updated);
        fs.copyFileSync('tools/native/git-count.cjs',path.join(dir,'out/chefo-count.cjs'));
        fs.copyFileSync(wasm,path.join(dir,'out/chefo.wasm'));
    }
}
