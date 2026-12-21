// SPDX-License-Identifier: MIT
// Runs on protected main. No package installation or execution of build outputs.
import fs from 'node:fs';
import { createHash, createPublicKey, verify } from 'node:crypto';
import assert from 'node:assert/strict';
import publisher from '../theia-extensions/updater/src/electron-main/update/publisher.json' with {type:'json'};

const { TAG, SIGNATURE, PAYLOAD, GITHUB_OUTPUT }=process.env;
assert.match(TAG,/^v\d+\.\d+\.\d+(?:-(?:alpha|beta|rc)\.\d+)?$/);
const version=TAG.slice(1);
const files=[];
const folder='outgoing/';
fs.mkdirSync(folder);
async function digest(file) {
    const hash=createHash('sha256');
    for await(const buf of fs.createReadStream(file))hash.update(buf);
    return hash.digest('hex');
}
for (const [os,name] of [
    ['windows-2022','Chefo-Setup-'+version+'-x64.exe'],
    ['macos-15','Chefo-'+version+'-mac-arm64.dmg'],
    ['macos-15-intel','Chefo-'+version+'-mac-x64.dmg']
]) {
    const src='bundles/chefo-'+os+'/'+name;
    const stat=fs.lstatSync(src);
    assert.ok(stat.isFile() && stat.size>100_000_000 && stat.size<2**31);
    const handle=fs.openSync(src,'r');
    const exe=name.endsWith('.exe');
    const magic=Buffer.alloc(exe?2:4);
    fs.readSync(handle,magic,0,magic.length,exe?0:stat.size-512);
    fs.closeSync(handle);
    assert.equal(magic.toString(),exe?'MZ':'koly');
    files.push({name,size:stat.size,sha256:await digest(src)});
    fs.renameSync(src,folder+name);
}
const path='releases/'+version+'.md';
const notes=fs.existsSync(path)?fs.readFileSync(path,'utf8').trim():process.env.CHANGES.trim().slice(0,500);
assert.ok(notes && notes.length<=1000 && !/[\x00-\x08]/.test(notes));
const bytes=Buffer.from(JSON.stringify({product:'com.rchefo.chefo',version,notes,files}));
const payload=bytes.toString('base64');
if(!SIGNATURE){
    fs.appendFileSync(GITHUB_OUTPUT,'payload='+payload+'\n');
} else {
    assert.equal(payload,PAYLOAD);
    assert.ok(verify(null,bytes,createPublicKey({key:publisher,format:'jwk'}),Buffer.from(SIGNATURE,'base64')));
    fs.writeFileSync(folder+'chefo-update.json',JSON.stringify({payload,signature:SIGNATURE})+'\n');
    fs.writeFileSync('notes.md',notes+'\n\nWindows x64 and native Apple Silicon and Intel macOS installers are included. Chefo verifies updates with its embedded release key. These builds have no commercial OS signature or Apple notarization.\n');
    fs.copyFileSync('NOTICE.md',folder+'NOTICE.md');
    fs.copyFileSync('bundles/chefo-windows-2022/THIRD-PARTY.txt',folder+'THIRD-PARTY.txt');
    for(const row of fs.readFileSync('configs/release-sources.txt','utf8').trim().split(/\r?\n/)){
        const [expected,name]=row.split('  ');
        assert.equal(await digest('sources/'+name),expected);
        fs.renameSync('sources/'+name,folder+name);
    }
    let sums='';
    for(const name of fs.readdirSync(folder).sort())sums+=await digest(folder+name)+'  '+name+'\n';
    fs.writeFileSync(folder+'SHA256SUMS.txt',sums);
}
