// SPDX-License-Identifier: MIT
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {authenticate}=require('../theia-extensions/updater/lib/electron-main/update/release.js');
test('release producer and client agree for every architecture, and reject changed artifacts',t=>{
    const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'chefo-release-'));
    t.after(()=>fs.rmSync(cwd,{recursive:true,force:true,maxRetries:5}));
    const write=(file,data)=>{
        fs.mkdirSync(path.dirname(path.join(cwd,file)),{recursive:true});
        fs.writeFileSync(path.join(cwd,file),data);
    };
    const read=file=>fs.readFileSync(path.join(cwd,file));
    const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
    const key=publicKey.export({format:'jwk'});
    write('scripts/release-assets.mjs',fs.readFileSync('scripts/release-assets.mjs'));
    write('theia-extensions/updater/src/electron-main/update/publisher.json',JSON.stringify(key));
    write('NOTICE.md','example');
    const platforms=[
        ['windows-2022','win32','x64','Chefo-Setup-2.0.0-x64.exe'],
        ['macos-15','darwin','arm64','Chefo-2.0.0-mac-arm64.dmg'],
        ['macos-15-intel','darwin','x64','Chefo-2.0.0-mac-x64.dmg']
    ];
    const create=()=>{
        for(const [job,os,arch,name] of platforms){
            const file='bundles/chefo-'+job+'/'+name;
            write(file,os==='win32'?'MZ':arch);
            const fd=fs.openSync(path.join(cwd,file),'r+');
            fs.ftruncateSync(fd,100000001);
            if(os==='darwin')fs.writeSync(fd,Buffer.from('koly'),0,4,100000001-512);
            fs.closeSync(fd);
        }
    };
    const run=(args={})=>execFileSync(process.execPath,['scripts/release-assets.mjs'],{
        cwd,stdio:'pipe',env:{...process.env,TAG:'v2.0.0',GITHUB_OUTPUT:'out',CHANGES:'Release test',SIGNATURE:'',...args}
    });
    create();
    run();
    const PAYLOAD=read('out').toString().trim().slice(8);
    const SIGNATURE=crypto.sign(null,Buffer.from(PAYLOAD,'base64'),privateKey).toString('base64');
    const reset=()=>fs.rmSync(path.join(cwd,'outgoing'),{recursive:true,force:true});
    reset();
    create();
    write('bundles/chefo-windows-2022/THIRD-PARTY.txt','third party');
    write('sources/source.tar.gz','fixture');
    write('configs/release-sources.txt',crypto.createHash('sha256').update('fixture').digest('hex')+'  source.tar.gz\n');
    run({PAYLOAD,SIGNATURE});
    const envelope=JSON.parse(read('outgoing/chefo-update.json'));
    const payload=JSON.parse(Buffer.from(envelope.payload,'base64'));
    for(const [,os,arch,name] of platforms){
        const assets=payload.files.map(f=>({...f,state:'uploaded',digest:'sha256:'+f.sha256}));
        const offer=authenticate(envelope,{assets,tag_name:'v2.0.0'},os,arch,key);
        assert.ok(offer.url.endsWith('/'+name));
        assert.ok(read('outgoing/SHA256SUMS.txt').toString().includes(offer.sha256+'  '+name));
    }
    reset();
    create();
    fs.appendFileSync(path.join(cwd,'bundles/chefo-macos-15',platforms[1][3]),'tamper');
    assert.throws(()=>run({PAYLOAD,SIGNATURE}));
    assert.ok(!fs.existsSync(path.join(cwd,'outgoing/chefo-update.json')));
});
