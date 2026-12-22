// SPDX-License-Identifier: MIT
// Fetch only the initial installer. The desktop must acquire its own update.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const key=crypto.createPublicKey({format:'jwk',key:require('../theia-extensions/updater/src/electron-main/update/publisher.json')});
const dist='applications/electron/dist/';
const {FROM,TO,EXPECT_ARCH}=process.env;
assert.equal(process.arch,EXPECT_ARCH);
for(const dir of [dist,'artifacts'])fs.mkdirSync(dir,{recursive:true});
const name=process.platform==='win32'?'Chefo-Setup-'+FROM+'-x64.exe':'Chefo-'+FROM+'-mac-'+EXPECT_ARCH+'.dmg';
async function verify(version,initial){
    assert.match(version,/^\d+\.\d+\.\d+(-(alpha|beta|rc)\.\d+)?$/);
    const fetchAsset=(file,target)=>execFileSync('gh',['release','download','v'+version,'-p',file,'-O',target],{stdio:'inherit'});
    const target='artifacts/'+version+'.json';
    fetchAsset('chefo-update.json',target);
    const envelope=JSON.parse(fs.readFileSync(target));
    const bytes=Buffer.from(envelope.payload,'base64');
    assert.ok(crypto.verify(null,bytes,key,Buffer.from(envelope.signature,'base64')));
    const payload=JSON.parse(bytes);
    assert.equal(payload.product,'com.rchefo.chefo');
    assert.equal(payload.version,version);
    if(!initial){
        fs.writeFileSync('artifacts/expected-notes.txt',payload.notes);
        return;
    }
    const pin=payload.files.find(f=>f.name===name);
    assert.ok(pin);
    fetchAsset(name,dist+name);
    assert.equal(fs.statSync(dist+name).size,pin.size);
    const hash=crypto.createHash('sha256');
    for await(const chunk of fs.createReadStream(dist+name))hash.update(chunk);
    assert.equal(hash.digest('hex'),pin.sha256);
}
verify(FROM,true).then(()=>process.argv.includes('--installer-only')?undefined:verify(TO,false))
    .catch(e=>{console.error(e);process.exitCode=1;});
