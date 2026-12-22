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
    buildServices();
}

export function buildServices() {
    const args=['--manifest-path','rust/services/Cargo.toml','--locked'];
    execFileSync('cargo',['build','--release',...args,'--target-dir','artifacts/services'],{stdio:'inherit'});
    const filename = {win32:'chefo_services.dll',darwin:'libchefo_services.dylib',linux:'libchefo_services.so'}[process.platform];
    fs.mkdirSync('vendor/native',{recursive:true});
    fs.copyFileSync('artifacts/services/release/'+filename,'vendor/native/chefo_services.node');
    const {packages}=JSON.parse(execFileSync('cargo',['metadata','--format-version','1',...args],{maxBuffer:16*1024*1024}));
    let notices='Chefo native services. Third-party notices for the locked Cargo dependency graph.\n';
    for(const pkg of packages.filter(p=>p.source)){
        const base=path.dirname(pkg.manifest_path);
        const files=fs.readdirSync(base).filter(f=>/^(license(-mit|-unicode)?|notice)$/i.test(f));
        const texts=files.map(f=>fs.readFileSync(path.join(base,f),'utf8'));
        if(!texts.length && /^napi($|-)/.test(pkg.name))texts.push(fs.readFileSync('licenses/napi-rs-MIT.txt','utf8'));
        if(!texts.length||!/(MIT|ISC)/.test(pkg.license))throw Error('Review the terms for '+pkg.name);
        notices+='\n'+pkg.name+' '+pkg.version+' '+pkg.license+'\n'+pkg.repository+'\n'+texts.join('\n')+'\n';
    }
    fs.writeFileSync('vendor/native/chefo-services-NOTICES.txt',notices);
}

export function adaptTools(id,dir) {
    if (id === 'xyz.local-history') {
        const file = path.join(dir,'out/src/history.controller.js');
        const before = fs.readFileSync(file,'utf8');
        const after = before.replace(/    purge\(document, settings, pattern\) \{[\s\S]*?\n    \}/,
            "    purge(document, settings, pattern) { require('./chefo-history.cjs').schedule(this,settings,pattern); }")
            .replace(/const files = (glob\.sync\(revisionPattern, [^\n]+?\));\s+if \(files && files.length > 0\)/,
                "const found = require('./chefo-history.cjs').hasRevision(revisionPattern, settings.historyPath);\n" +
                "                if (found ?? ($1.length > 0))")
            .replace('    getHistoryFiles(patternFilePath, settings, noLimit) {',
                "    async getHistoryFiles(patternFilePath, settings, noLimit) {\n" +
                "        const revisions = await require('./chefo-history.cjs').revisions(patternFilePath,settings.historyPath);\n" +
                "        if (revisions) return settings.maxDisplay && !noLimit ? revisions.slice(-settings.maxDisplay) : revisions;")
            .replace(/            let buffer;\s+buffer = fs.readFileSync\(source\);[\s\S]*?fs.writeFileSync\(target, buffer\);\s+return true;/,
                "            return require('./chefo-history.cjs').copy(source,target,timeout);");
        if (!['.schedule(this,','.copy(source,target,','.hasRevision(revisionPattern,','.revisions(patternFilePath,']
            .every(token=>after.split(token).length===2)) { throw Error('Review Local History adapter'); }
        fs.copyFileSync('tools/native/history.cjs',path.join(dir,'out/src/chefo-history.cjs'));
        fs.writeFileSync(file,after);
    }
    if (id === 'mhutchie.git-graph') {
        const file = path.join(dir,'out/dataSource.js');
        const body = fs.readFileSync(file,'utf8');
        const updated = body.replace(/getUncommittedChanges\(repo\) \{\s+return this\.spawnGit\((\['status', [^\n]+?\]), repo,[\s\S]*?\n    \}/,
            "getUncommittedChanges(repo) { return this._spawnGit($1, repo, require('./chefo-count.cjs'), true); }")
            .replace('    _spawnGit(args, repo, resolveValue) {','    _spawnGit(args, repo, resolveValue, keepBlocks = false) {')
            .replace(/(    _spawnGit\(args, repo, resolveValue, keepBlocks = false\) \{[\s\S]*?\}\))\)\.then\(\(values\) => \{/,
                '$1, keepBlocks).then((values) => {')
            .replace('reject(getErrorMessage(status.error, stdout, values[2]));',
                'reject(getErrorMessage(status.error, keepBlocks ? Buffer.concat(stdout) : stdout, values[2]));');
        const utilsPath = path.join(dir,'out/utils.js');
        const utils = fs.readFileSync(utilsPath,'utf8')
            .replace('function resolveSpawnOutput(cmd) {','function resolveSpawnOutput(cmd, keepBlocks = false) {')
            .replace('resolve(Buffer.concat(buffers))','resolve(keepBlocks ? buffers : Buffer.concat(buffers))');
        if (!["require('./chefo-count.cjs'), true)",', keepBlocks).then((values)', 'keepBlocks ? Buffer.concat(stdout)']
            .every(token=>updated.split(token).length===2) || !utils.includes('cmd, keepBlocks = false') ||
            !utils.includes('keepBlocks ? buffers :')) { throw Error('Review Git Graph count adapter'); }
        fs.writeFileSync(utilsPath,utils);
        fs.writeFileSync(file,updated);
        fs.copyFileSync('tools/native/git-count.cjs',path.join(dir,'out/chefo-count.cjs'));
        fs.copyFileSync(wasm,path.join(dir,'out/chefo.wasm'));
    }
}
