// SPDX-License-Identifier: MIT
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Readable}=require('node:stream');
require('reflect-metadata');
const {FileUri}=require('@theia/core/lib/common/file-uri');
const {DiskFileSystemProvider}=require('@theia/filesystem/lib/node/disk-file-system-provider');
const {listDirectory,nativeServices}=require('../applications/electron/directory.mjs');
const {createFilter}=require('../applications/electron/quick-open.mjs');
const {wasm}=require('../applications/electron/search-build.mjs');
const history=require('../tools/native/history.cjs');
// Exercise the actual release library without replacing the local build.
process.env.CHEFO_NATIVE_DIR=path.resolve(process.env.CHEFO_TEST_NATIVE_DIR||'vendor/native');
const addon=nativeServices();
assert.ok(addon,'The selected native service library must load');
function tmp(t){
    const root=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'chefo-native-')));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true,maxRetries:5}));
    return root;
}
test('native listing preserves files, folders, Unicode, links, dangling links and changes',async t=>{
    const root=tmp(t),uri=FileUri.create(root);
    const disk=new DiskFileSystemProvider();
    disk.logger={error:()=>{}};
    const check=async()=>assert.deepEqual((await listDirectory(disk,uri,addon)).sort(),(await disk.readdir(uri)).sort());
    await check();
    for(const file of ['cake.ts','tarte #4.txt','é雪🫕','report.2026','.recipe'])fs.writeFileSync(path.join(root,file),'x');
    const dir=path.join(root,'sauces');
    fs.mkdirSync(dir);
    fs.symlinkSync(dir,path.join(root,'alias'),process.platform==='win32'?'junction':'dir');
    await check();
    fs.rmdirSync(dir);
    fs.renameSync(path.join(root,'cake.ts'),path.join(root,'cake.js'));
    await check();
    await assert.rejects(addon.directory(path.join(root,'missing')));
});
test('expiry remains read-only and agrees with the JS provider across concurrent roots',async t=>{
    const files=[];
    for(const folder of [tmp(t),tmp(t)]){
        for(let i=0;i<260;i++){
            const name=path.join(folder,'rev-'+i+'-é.ts');
            fs.writeFileSync(name,'ok');
            files.push(name);
        }
        files.push(folder,path.join(folder,'gone'));
    }
    const cutoff=Date.now()+60000;
    const [early,late]=await Promise.all([addon.expired(files,1),addon.expired(files,cutoff)]);
    assert.deepEqual(early,[]);
    assert.deepEqual(new Set(late),new Set(await history.scan(files,cutoff)));
    assert.equal(late.length,520);
});
test('Git status processing counts CR, CRLF and LF in arbitrary bytes',()=>{
    for(const size of [0,1,5,2048,60001]){
        const bytes=Buffer.concat([Buffer.from('A\r\nB\rC\n\n'.repeat(size)),Buffer.from([255,0,13,10,13])]);
        assert.equal(addon.statusCount(bytes),bytes.toString().split(/\r\n|\r|\n/).length-1);
    }
});
test('Git Graph counts the original stdout blocks and retains unmodified error bytes',()=>{
    const count=require('../tools/native/git-count.cjs');
    const records=Buffer.from('?? a\r\n M 文.txt\n?? b\r?? x\r\n'.repeat(8192));
    for(const width of [255,256,257,8192,65536]){
        const parts=[Buffer.alloc(0)];
        for(let i=0;i<records.length;i+=width)parts.push(records.subarray(i,i+width),Buffer.alloc(0));
        assert.equal(addon.statusBlocks(parts),4*8192);
        assert.equal(count(parts),4*8192);
        assert.deepEqual(Buffer.concat(parts),records);
    }
    assert.equal(count([]),0);
    assert.equal(count([Buffer.from('a\n')]),1);
    const out='vendor/productivity/mhutchie.git-graph/extension/out/';
    const source=fs.readFileSync(out+'dataSource.js','utf8');
    assert.match(source,/keepBlocks \? Buffer.concat\(stdout\) : stdout/);
    const utils=fs.readFileSync(out+'utils.js','utf8');
    assert.match(utils,/resolve\(keepBlocks \? buffers : Buffer.concat\(buffers\)\)/);
});
test('timestamp discovery preserves upstream glob order, absolute paths, renames and fallbacks',async t=>{
    const root=tmp(t);
    const glob=require('../vendor/productivity/xyz.local-history/extension/node_modules/glob');
    const options={cwd:root.split(path.sep).join('/'),absolute:true};
    const folder=path.join(root,'src');
    fs.mkdirSync(folder);
    const mask='_'+'[0-9]'.repeat(14);
    const query=async name=>{
        for(const pattern of [path.join(folder,name+mask+'.js'),path.join('src',name+mask+'.js')]){
            const expected=glob.sync(pattern,options);
            assert.deepEqual(await history.revisions(pattern,root),expected);
            assert.equal(history.hasRevision(pattern,root),Boolean(expected.length));
        }
    };
    for(const name of ['te.st','.menu','\u96ea']){
        await query(name);
        const file=d=>path.join(folder,name+'_'+d+'.js');
        for(const date of ['20260306010011','20260106010010','2026010601001x','2026010601001','202601060100101']){
            fs.writeFileSync(file(date),'x');
        }
        await query(name);
        fs.renameSync(file('20260306010011'),file('gone'));
        await query(name);
    }
    for(const pattern of ['**/*.js','other/a'+mask,'[bc]'+mask,'*.ts'+mask,'{x,y}'+mask,'abc'+mask+mask]){
        assert.equal(await history.revisions(pattern,root),undefined);
        assert.equal(history.hasRevision(pattern,root),undefined);
    }
});
test('pruning does not follow links, delete new snapshots or enumerate unrelated files',async t=>{
    const root=tmp(t),keep=path.join(root,'keep'),sub=path.join(root,'sub');
    const expired=path.join(root,'expired'),link=path.join(root,'link');
    fs.mkdirSync(sub);
    fs.writeFileSync(keep,'keep');
    fs.writeFileSync(expired,'old');
    fs.symlinkSync(process.platform==='win32'?sub:keep,link,process.platform==='win32'?'junction':'file');
    await addon.prune([keep],1);
    assert.deepEqual(await addon.prune([link,sub,expired,expired],Date.now()+60000),[]);
    assert.equal(fs.readFileSync(keep,'utf8'),'keep');
    assert.equal(fs.lstatSync(link).isSymbolicLink(),true);
    assert.equal(fs.existsSync(expired),false);
    assert.ok(fs.statSync(sub).isDirectory());
    assert.throws(()=>addon.prune(['relative'],1));
    assert.throws(()=>addon.prune([keep],Infinity));
});
test('busy snapshots do not block other revisions and replacements survive retry',async t=>{
    const dir=tmp(t),locked=path.join(dir,'busy'),other=path.join(dir,'other');
    fs.writeFileSync(locked,'old');
    fs.writeFileSync(other,'old');
    const unlink=fs.promises.unlink;
    const cutoff=Date.now()+60000;
    let calls=0,changed=false;
    const stat=fs.promises.lstat;
    t.mock.method(fs.promises,'lstat',async file=>changed&&file===locked?
        {isFile:()=>true,birthtimeMs:cutoff}:stat(file));
    t.mock.method(fs.promises,'unlink',async file=>{
        if(file===locked){
            calls++;
            changed=true;
            throw Object.assign(Error('locked'),{code:'EBUSY'});
        }
        return unlink(file);
    });
    await history.purge([locked,other],cutoff);
    assert.equal(calls,1);
    assert.ok(fs.existsSync(locked));
    assert.equal(fs.existsSync(other),false);
    t.mock.restoreAll();
});
test('native filtering preserves matching records across every byte split and concurrent queries',async()=>{
    const input=Buffer.from('2/ABC.css\nx/not.js\nZ/alphaBRAVOcarrot.js\n雪/abc.js\r\nX/aBC.js\nfinal.js');
    const filter=createFilter(fs.readFileSync(wasm).toString('base64'));
    const expected=['Z/alphaBRAVOcarrot.js','雪/abc.js','X/aBC.js'];
    assert.equal(addon.candidates(input,['abc','js'],false).toString().includes('not.js'),false);
    await Promise.all(Array.from({length:input.length+1},async(_,n)=>{
        const keep=[];
        for await(const data of filter(Readable.from([input.subarray(0,n),input.subarray(n)]),['abc','js']))keep.push(data);
        assert.deepEqual(Buffer.concat(keep).toString().split(/\r?\n/).filter(s=>/a.*b.*c/i.test(s)&&/j.*s/i.test(s)),expected);
    }));
});
test('theme staging copies independent bytes and leaves the packaged source untouched',async t=>{
    const source=tmp(t),dest=tmp(t);
    fs.mkdirSync(path.join(source,'icons'));
    for(let n=0;n<200;n++)fs.writeFileSync(path.join(source,'icons',n+'.svg'),String(n));
    await addon.copyTheme(source,dest);
    for(let n=0;n<200;n++)assert.equal(fs.readFileSync(path.join(dest,'icons',n+'.svg'),'utf8'),String(n));
    fs.writeFileSync(path.join(dest,'icons','1.svg'),'changed');
    assert.equal(fs.readFileSync(path.join(source,'icons','1.svg'),'utf8'),'1');
});
