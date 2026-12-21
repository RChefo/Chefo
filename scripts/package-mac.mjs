// SPDX-License-Identifier: MIT
// Package on the target CPU. Build an ad-hoc app for testing without a Developer ID.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Resvg } from '@resvg/resvg-js';
import yaml from 'js-yaml';
if (process.platform !== 'darwin' || !['arm64','x64'].includes(process.arch)) { throw Error('Native Mac runner required'); }
const run = (cmd,...args) => execFileSync(cmd,args,{stdio:'inherit'});
const logo = fs.readFileSync('theia-extensions/product/src/browser/icons/ember.svg','utf8');
process.chdir('applications/electron');
const config = yaml.load(fs.readFileSync('electron-builder.yml','utf8'));
delete config.nsis;
delete config.win;
const prefix = 'Chefo-${version}-mac-' + process.arch;
const set = 'resources/Chefo.iconset';
fs.mkdirSync(set,{recursive:true});
for (const size of [16,32,128,256,512]) {
    for (const scale of [1,2]) {
        const icon = new Resvg(logo,{fitTo:{mode:'width',value:size*scale}});
        fs.writeFileSync(set+'/icon_'+size+'x'+size+(scale===2?'@2x':'')+'.png',icon.render().asPng());
    }
}
run('iconutil','-c','icns',set);
const developerID=process.env.CHEFO_MAC_IDENTITY?.trim();
const notarize=process.env.CHEFO_NOTARIZE==='1';
if (notarize && (!developerID || !process.env.APPLE_KEYCHAIN_PROFILE)) {
    throw Error('Notarization needs an explicit Developer ID and notarytool keychain profile');
}
if (developerID) {
    config.forceCodeSigning=true;
    config.afterPack=path.resolve('../../scripts/mac-permissions.cjs');
}
config.mac = {
    identity:developerID || null,notarize,bundleShortVersion:JSON.parse(fs.readFileSync('package.json')).version,icon:'resources/Chefo.icns',category:'public.app-category.developer-tools',
    target:['dmg'],artifactName:prefix+'.${ext}',hardenedRuntime:Boolean(developerID),
    publish:{provider:'github',owner:'RChefo',repo:'Chefo'}
};
config.dmg = {title:'Chefo', contents:[{x:139,y:151,type:'file'},{x:405,y:151,type:'link',path:'/Applications'}]};
const cfg='mac-build.json';
fs.writeFileSync(cfg,JSON.stringify(config));
const build=(...args)=>run('yarn','electron-builder','--config',cfg,'--mac',...args,'--'+process.arch,'--publish','never');
build('--dir');
const app = path.resolve('dist',process.arch==='x64'?'mac':'mac-arm64','Chefo.app');
const resources=path.join(app,'Contents/Resources');
const executable=path.join(app,'Contents/MacOS/Chefo');
if (!fs.existsSync(executable)) { throw Error('No packaged executable at '+executable); }
if (!developerID) {
    const {permissions}=await import('./mac-permissions.cjs');
    permissions(resources);
    run('codesign','--force','--deep','--sign','-',app);
} else {
    run('codesign','--verify','-R=anchor apple generic and certificate leaf[field.1.2.840.113635.100.6.1.13] exists',app);
    if(notarize)run('xcrun','stapler','validate',app);
}
run('codesign','--verify','--deep','--strict',app);
run('lipo',executable,'-verify_arch',process.arch==='arm64'?'arm64':'x86_64');
build('dmg','--prepackaged',app);
run('shasum','-a','256',...fs.readdirSync('dist').filter(f=>f.endsWith('.dmg')).map(f=>'dist/'+f));
for (const name of fs.readdirSync('dist').filter(x=>x.endsWith('-mac.yml'))) {
    fs.renameSync('dist/'+name,'dist/'+name.replace('-mac.yml','-mac-'+process.arch+'.yml'));
}
