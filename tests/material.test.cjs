// SPDX-License-Identifier: MIT
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { id, digest, version } = require('../applications/electron/scripts/material-theme.js');
const source = path.resolve('vendor/material-' + version);
const shipped = path.resolve('applications/electron/dist/win-unpacked/resources/app/icon-themes', id);
const upstream = path.join(source, id);
const read = filename => JSON.parse(fs.readFileSync(filename));
const pkg = read(path.join(upstream, 'extension/package.json'));
const theme = read(path.join(upstream, 'extension/dist/material-icons.json'));

test('original Material VSIX, attribution and complete extension survive packaging', () => {
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(source + '.vsix')).digest('hex'), digest);
    assert.equal(pkg.publisher + '.' + pkg.name, id);
    assert.equal(pkg.version, version);
    assert.equal(pkg.license, 'MIT');
    assert.equal(pkg.contributes.commands.length, 11);
    assert.equal(Object.keys(pkg.contributes.configuration.properties).length, 17);
    assert.equal(require('../applications/electron/package.json').theia.frontend.config.defaultIconTheme,
        pkg.contributes.iconThemes[0].id);
    assert.match(fs.readFileSync(path.join(shipped,'extension/LICENSE.txt'),'utf8'), /Material Extensions/);
    assert.ok(fs.existsSync(path.join(shipped,'extension',pkg.main)));
    const files = fs.readdirSync(upstream,{ recursive:true, withFileTypes:true });
    for (const f of files.filter(f=>f.isFile())) {
        const name = path.relative(upstream,path.join(f.parentPath, f.name));
        assert.ok(fs.readFileSync(path.join(upstream,name)).equals(fs.readFileSync(path.join(shipped,name))), name);
    }
});

test('all Material mappings point to bundled definitions and SVGs', () => {
    const defs = theme.iconDefinitions;
    assert.equal(Object.keys(defs).length,1261);
    for (const item of Object.values(defs)) {
        const src = path.join(shipped,'extension/dist',item.iconPath);
        assert.ok(src.startsWith(path.join(shipped,'extension/icons') + path.sep));
        assert.match(fs.readFileSync(src,'utf8'), /<svg\b/);
    }
    let count = 0;
    for (const variant of [theme,theme.light,theme.highContrast]) {
        for (const group of ['folderNames','folderNamesExpanded','fileNames','fileExtensions','languageIds','rootFolderNames','rootFolderNamesExpanded']) {
            for (const [name,id] of Object.entries(variant[group] || {})) {
                assert.ok(Object.hasOwn(defs,id),name);
                count++;
            }
        }
    }
    assert.equal(count,13403);
    for (const key of ['file','folder','folderExpanded','rootFolder','rootFolderExpanded']) {
        assert.ok(Object.hasOwn(defs,theme[key]),key);
    }
});
