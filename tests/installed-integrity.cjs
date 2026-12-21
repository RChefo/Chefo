// SPDX-License-Identifier: MIT
// Compare the actual installed payload, including executables and language packs.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const reference = path.resolve(process.argv[2] || 'applications/electron/dist/win-unpacked');
const installation = path.dirname(process.env.CHEFO_EXE || '');
if (!path.isAbsolute(installation) || !fs.existsSync(path.join(installation,'Chefo.exe')) ||
    fs.realpathSync(installation) === fs.realpathSync(reference)) {
    throw Error('Set CHEFO_EXE to the installed application outside the unpacked build');
}
const hash = async file => {
    const h = crypto.createHash('sha256');
    if (fs.statSync(file).size < 1024 * 1024) { h.update(fs.readFileSync(file)); }
    else { for await (const chunk of fs.createReadStream(file)) { h.update(chunk); } }
    return h.digest('hex');
};
async function compare() {
    const result = { version:require('../package.json').version, files:0, bytes:0, mismatches:[] };
    for (const item of fs.readdirSync(reference,{recursive:true,withFileTypes:true})) {
        if (!item.isFile()) { continue; }
        const src = path.join(item.parentPath,item.name);
        const relative = path.relative(reference,src);
        const dest = path.join(installation,relative);
        result.files++;
        result.bytes += fs.statSync(src).size;
        if (!fs.existsSync(dest) || await hash(src) !== await hash(dest)) { result.mismatches.push(relative); }
    }
    result.unexpected=[];
    for (const item of fs.readdirSync(installation,{recursive:true,withFileTypes:true})) {
        if (!item.isFile()) { continue; }
        const relative=path.relative(installation,path.join(item.parentPath,item.name));
        if (!['Uninstall Chefo.exe','uninstallerIcon.ico'].includes(relative) && !fs.existsSync(path.join(reference,relative))) {
            result.unexpected.push(relative);
        }
    }
    fs.writeFileSync('artifacts/installed-integrity.json',JSON.stringify(result,null,2));
    console.log(result.files,'files',result.bytes,'bytes',result.mismatches.length,'mismatches');
    assert.deepEqual(result.mismatches,[]);
    assert.deepEqual(result.unexpected,[]);
}
compare().catch(e=>{console.error(e);process.exitCode=1;});
