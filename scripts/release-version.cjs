// SPDX-License-Identifier: MIT
// A version tag sets all of Chefo's own package versions in the clean build tree.
const fs=require('node:fs');
const tag=process.argv[2] || '';
if(!/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(?:alpha|beta|rc)\.(0|[1-9]\d*))?$/.test(tag))throw Error('Use a semver v tag');
const version=tag.slice(1);
const pkg = file => JSON.parse(fs.readFileSync(file));
const save = (file,obj) => fs.writeFileSync(file,JSON.stringify(obj,null,2)+'\n');
for(const dir of ['.','applications/electron','tools/profiles','tools/languages',...['product','updater','launcher','discord'].map(id=>'theia-extensions/'+id)]){
    const file=dir+'/package.json';
    const app=pkg(file);
    app.version=version;
    for(const name of Object.keys(app.dependencies || {}))if(/^chefo-.*-ext$/.test(name))app.dependencies[name]=version;
    save(file,app);
    if(dir.startsWith('tools/')){
        const manifest=dir+'/extension.vsixmanifest';
        fs.writeFileSync(manifest,fs.readFileSync(manifest,'utf8').replace(/(<Identity\b[^>]*? Version=")[^"]+/,(_,start)=>start+version));
    }
}
const file='tools/languages/package-lock.json';
const lock=pkg(file);
lock.packages[''].version=lock.version=version;
save(file,lock);
