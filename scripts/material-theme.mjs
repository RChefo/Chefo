// SPDX-License-Identifier: MIT
// Build-time only. Chefo never downloads a theme when it is installed or started.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import material from '../applications/electron/scripts/material-theme.js';
const { version, id, digest } = material;
const base = 'vendor/material-' + version;
const file = base + '.vsix';
const target = base + '/' + id;
const url = 'https://github.com/material-extensions/vscode-material-icon-theme/releases/download/v' +
    version + '/material-icon-theme-' + version + '.vsix';
fs.mkdirSync('vendor', { recursive: true });
if (!fs.existsSync(file)) {
    const response = await fetch(url);
    if (!response.ok) { throw Error('Could not fetch Material Icon Theme ' + response.status); }
    const data = Buffer.from(await response.arrayBuffer());
    if (createHash('sha256').update(data).digest('hex') !== digest) { throw Error('Theme download did not match the pin'); }
    fs.writeFileSync(file, data);
}
if (createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== digest) {
    throw Error('Incorrect upstream VSIX digest');
}
fs.mkdirSync(target, { recursive: true });
execFileSync('tar', ['-xf', file, '-C', target]);
const manifest = JSON.parse(fs.readFileSync(target + '/extension/package.json'));
if (manifest.version !== version || manifest.publisher + '.' + manifest.name !== id ||
    !fs.existsSync(target + '/extension/' + manifest.main)) { throw Error('Incomplete Material Icon Theme'); }
console.log('Verified', id, version);
