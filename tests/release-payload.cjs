// SPDX-License-Identifier: MIT
// Cross-machine diagnostic for an already authenticated, locally extracted
// Windows installer. Keep same-build byte checks in language-tools.test.cjs.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const root=path.resolve(process.argv[2],'resources');
const tag=process.argv[3];
assert.match(tag,/^v\d+\.\d+\.\d+(-[a-z]+\.\d+)?$/);
const app=path.join(root,'app/language-tools/chefo.language-tools/extension');
const source=execFileSync('git',['show',tag+':tools/languages/index.js']);
const deployed=fs.readFileSync(path.join(app,'index.js'));
const lines=b=>b.toString('utf8').replace(/\r\n/g,'\n');
assert.equal(lines(source),lines(deployed));
console.log('Adapter matches tagged source after line ending normalization. Byte identical:',source.equals(deployed));
const pkg=JSON.parse(fs.readFileSync(path.join(app,'package.json')));
assert.equal('v'+pkg.version,tag);
for(const [name,version] of Object.entries(pkg.dependencies)){
    const installed=JSON.parse(fs.readFileSync(path.join(app,'node_modules',name,'package.json')));
    assert.equal(installed.version,version,name);
}
assert.ok(fs.statSync(path.join(app,'THIRD-PARTY.txt')).size>10000);
const local=path.resolve('vendor/native'),native=path.join(root,'native');
const info=folder=>execFileSync(path.join(local,'go/bin/go.exe'),['version','-m',path.join(folder,'bin/gopls.exe')],
    {encoding:'utf8'}).replace(path.join(folder,'bin/gopls.exe'),'gopls.exe');
const installed=info(native),built=info(local);
assert.ok(fs.readFileSync(path.join(native,'gopls-notices.txt'),'utf8').startsWith(installed));
const noCgo=data=>data.split('\n').filter(s=>!s.startsWith('\tbuild\tCGO_'));
assert.deepEqual(noCgo(installed),noCgo(built));
console.log('Go compiler, modules, module checksums and non-CGO settings match. Local and packaged:',
    [built,installed].map(s=>s.match(/CGO_ENABLED=\d/)[0]));
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const clang=require('../configs/language-tools.json').clangd.version;
for(const bin of ['go/bin/go.exe','rustfmt/bin/rustfmt.exe','go/bin/gofmt.exe','bin/shfmt.exe','clangd_'+clang+'/bin/clangd.exe']){
    assert.equal(digest(path.join(native,bin)),digest(path.join(local,bin)),bin);
}
console.log('Five other native language tools match byte for byte.');
