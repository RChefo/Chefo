// SPDX-License-Identifier: MIT
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {generateKeyPairSync,sign,createHash}=require('node:crypto');
const api=require('../theia-extensions/updater/lib/electron-main/update/release.js');
const {publicKey,privateKey}=generateKeyPairSync('ed25519');
const key=publicKey.export({format:'jwk'});
const version='1.5.0-beta.2';
const bytes=Buffer.from('test fixture data');
const files=[['win32','x64'],['darwin','arm64'],['darwin','x64']].map(([os,arch])=>({
    name:api.installer(version,os,arch),size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')
}));
const release={tag_name:'v'+version,prerelease:true,assets:[...files.map(f=>({...f,state:'uploaded',digest:'sha256:'+f.sha256})),{name:'chefo-update.json',state:'uploaded'}]};
function envelope(changes={}){
    const data=Buffer.from(JSON.stringify({version,product:'com.rchefo.chefo',notes:'Test',files,...changes}));
    return {payload:data.toString('base64'),signature:sign(null,data,privateKey).toString('base64')};
}
test('stable, preview, drafts, missing manifests and downgrade protection',()=>{
    const stable={...release,tag_name:'v1.4.9',prerelease:false};
    const list=[{...stable,draft:true,tag_name:'v3.0.0'},stable,{...stable,assets:[],tag_name:'v2.0.0'},release];
    assert.equal(api.select(list,'1.4.0',false),stable);
    assert.equal(api.select(list,'1.4.0',true),release);
    assert.equal(api.select(list,version,true),undefined);
    assert.equal(api.select(list,'1.5.0',true),undefined);
});
test('publisher, product, version, metadata and architecture are bound to the signed bytes',()=>{
    const check=(e,r=release)=>api.authenticate(e,r,'win32','x64',key);
    assert.throws(()=>api.authenticate(envelope(),release,'win32','x64'),/signature/);
    assert.throws(()=>check({...envelope(),payload:envelope({notes:'altered'}).payload}),/signature/);
    for(const c of [{product:'other'},{version:'2.2.2'},{files:files.slice(1)},{files:files.concat(files)}])assert.throws(()=>check(envelope(c)));
    for(const c of [{size:123},{digest:'bad'},{state:'new'}])assert.throws(()=>check(envelope(),{...release,assets:[{...release.assets[0],...c}]}));
    for(const [platform,arch,i] of [['win32','x64',0],['darwin','arm64',1],['darwin','x64',2]]){
        const offer=api.authenticate(envelope(),release,platform,arch,key);
        assert.equal(offer.url,'https://github.com/RChefo/Chefo/releases/download/v'+version+'/'+files[i].name);
    }
    assert.throws(()=>api.installer(version,'win32','arm64'));
});
test('real HTTP interruption, cancellation, HTTP error, corruption and clean retry',async t=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),'chefo-http-'));
    const server=require('node:http').createServer((req,res)=>{
        if(req.url==='/404')return res.writeHead(404).end();
        if(req.url==='/short')return res.end(bytes.subarray(1));
        if(req.url==='/large')return res.end(Buffer.concat([bytes,bytes]));
        if(req.url==='/corrupt')return res.end(Buffer.alloc(bytes.length));
        res.write(bytes.subarray(0,4));
        setTimeout(()=>req.url==='/drop'?res.destroy():res.end(bytes.subarray(4)),80);
    });
    await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
    t.after(()=>{server.close();server.closeAllConnections();fs.rmSync(root,{recursive:true,force:true,maxRetries:5});});
    const offer=api.authenticate(envelope(),release,'win32','x64',key);
    const get=async name=>{
        const file=path.join(root,name);
        const control=new AbortController(),{signal}=control,log=[];
        const response=await fetch('http://127.0.0.1:'+server.address().port+'/'+name,{signal});
        await api.download(response,file,offer,signal,p=>{log.push(p);if(name==='cancel')control.abort();});
        await api.verifyPackage(file,offer,signal);
        assert.equal(log.at(-1),100);
    };
    for(const name of ['drop','cancel','short','large','404','corrupt'])await assert.rejects(get(name));
    await get('retry');
});

test('cleanup removes completed control files but keeps live jobs, mounted images, backups and unrelated data',async t=>{
    const parent=fs.mkdtempSync(path.join(os.tmpdir(),'chefo-stage-'));
    t.after(()=>fs.rmSync(parent,{recursive:true,force:true,maxRetries:5}));
    const stages=['abc123','def456','uvw000','aaa000','bbb001','ccc002'].map(suffix=>path.join(parent,'.chefo-update-'+suffix));
    for(const stage of stages){
        fs.mkdirSync(stage);
        fs.writeFileSync(path.join(stage,'approved'),'');
        fs.writeFileSync(path.join(stage,'prepared'),version);
        fs.writeFileSync(path.join(stage,'finished'),'done');
    }
    fs.writeFileSync(path.join(stages[0],'chefo-helper.exe'),'worker');
    fs.mkdirSync(path.join(stages[1],'image'));
    fs.mkdirSync(path.join(stages[2],'previous'));
    fs.unlinkSync(path.join(stages[3],'finished'));
    fs.mkdirSync(path.join(stages[4],'image'));
    fs.writeFileSync(path.join(stages[4],'image','mounted'),'keep');
    fs.writeFileSync(path.join(stages[5],'file'),'keep');
    await api.cleanupFinished(parent);
    assert.deepEqual(stages.map(p=>fs.existsSync(p)),[false,false,true,true,true,true]);
    for(const dir of stages.slice(2))assert.ok(fs.existsSync(path.join(dir,'approved')));
});

test('automatic startup checks retry once, honor the interval and stop even during a check',async t=>{
    const {CheckSchedule}=require('../theia-extensions/updater/lib/electron-main/update/schedule.js');
    const schedule=new CheckSchedule();
    t.mock.timers.enable({apis:['setTimeout']});
    let checks=0;
    const tick=async n=>{t.mock.timers.tick(n);await new Promise(r=>setImmediate(r));};
    schedule.start(15,async()=>{checks++;return true;});
    await tick(9999);assert.equal(checks,0);
    await tick(1);assert.equal(checks,1);
    await tick(29999);assert.equal(checks,1);
    await tick(1);assert.equal(checks,2);
    await tick(899999);assert.equal(checks,2);
    await tick(1);assert.equal(checks,3);
    schedule.start(15,async()=>{checks++;return false;});
    await tick(10000);await tick(30000);assert.equal(checks,4);
    schedule.start(15,async()=>{checks++;schedule.stop();return true;});
    await tick(10000);await tick(3600000);assert.equal(checks,5);
});
