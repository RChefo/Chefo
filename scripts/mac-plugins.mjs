// SPDX-License-Identifier: MIT
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
if (process.platform !== 'darwin') { throw Error('Use the native macOS runner'); }
const pins = JSON.parse(fs.readFileSync('configs/darwin-' + process.arch + '.json'));
const pkg = fs.readFileSync('package.json');
const project = JSON.parse(pkg);
delete project.theiaPlugins['redhat.java'];
try {
    fs.writeFileSync('package.json',JSON.stringify(project,null,2));
    execFileSync('yarn',['download:plugins'],{stdio:'inherit'});
} finally { fs.writeFileSync('package.json',pkg); }
for (const [name,dir] of [['redhat.java','plugins/redhat.java'],['git','vendor/MinGit']]) {
    const pin = pins[name];
    const response = await fetch(pin.url);
    if (!response.ok) { throw Error('Could not fetch '+name+' '+response.status); }
    const buf = Buffer.from(await response.arrayBuffer());
    if (createHash('sha256').update(buf).digest('hex') !== pin.sha256) { throw Error('Incorrect '+name+' digest'); }
    fs.mkdirSync(dir,{recursive:true});
    execFileSync('tar',['-xf','-','-C',dir],{input:buf});
}
execFileSync('vendor/MinGit/bin/git',['--version'],{stdio:'inherit'});
