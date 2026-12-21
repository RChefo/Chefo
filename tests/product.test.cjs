const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const app = require('../applications/electron/package.json');
const expected = require('../configs/extensions.json');
const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'applications/electron');
const dist = path.join(dir, 'dist');
const read = file => fs.readFileSync(path.join(dir, file), 'utf8');

test('Chefo metadata, config isolation and version', () => {
    assert.equal(app.productName, 'Chefo');
    assert.equal(app.version, require('../package.json').version);
    assert.equal(app.theia.frontend.config.applicationName, app.productName);
    assert.equal(app.theia.backend.config.configurationFolder, '.chefo');
    assert.match(read('electron-builder.yml'), /appId: com\.rchefo\.chefo/);
    assert.match(read('lib/frontend/index.html'), /<title>Chefo<\/title>/);
    assert.equal(read('lib/frontend/index.html').match(/class="theia-preload"/g).length, 1);
});

test('all 73 Theia packages match the desktop baseline', () => {
    const deps = Object.entries(app.dependencies).filter(([name]) => name.startsWith('@theia/'));
    assert.equal(deps.length, 73);
    assert.equal(deps.filter(([name]) => name.startsWith('@theia/ai-')).length, 25);
    for (const [name, version] of deps) {
        assert.equal(version, '1.78.0');
        assert.equal(require(name + '/package.json').version, version);
    }
});

test('bundled extension identities and versions', () => {
    assert.equal(Object.keys(expected).length, 98);
    for (const [id, version] of Object.entries(expected)) {
        const base = id === 'PKief.material-icon-theme' ? '../vendor/material-' + version : '../plugins';
        const manifest = require(base + '/' + id + '/extension/package.json');
        assert.equal((manifest.publisher + '.' + manifest.name).toLowerCase(), id.toLowerCase());
        assert.equal(manifest.version, version, id);
    }
});

test('all Windows shell icon resolutions and installer bitmap', () => {
    const icon = fs.readFileSync(path.join(dir, 'resources/Chefo.ico'));
    assert.equal(icon.readUInt16LE(2), 1);
    assert.equal(icon.readUInt16LE(4), 10);
    for (let i = 0; i < 10; i++) {
        const p = 6 + 16 * i;
        const frame = icon.readUInt32LE(p + 12);
        assert.equal(icon.readUInt16BE(frame), 0x8950);
        assert.equal(icon.readUInt32BE(frame + 16), icon[p] || 256);
    }
    const bmp = fs.readFileSync(path.join(dir, 'resources/sidebar.bmp'));
    assert.equal(bmp.readUInt32LE(18), 164);
    assert.equal(bmp.readUInt32LE(22), 314);
});

test('accessibility and product styling are included', () => {
    const css = read('lib/frontend/bundle.css');
    for (const selector of ['chef-find', 'chef-action', 'chef-home', 'prefers-reduced-motion', 'focus-visible']) {
        assert.ok(css.includes(selector), selector);
    }
    assert.ok(read('lib/frontend/bundle.js').includes('Chefo Flour'));
});

test('packaged runtime includes native components, Git, notices and extensions', () => {
    const resources = path.join(dist, 'win-unpacked/resources');
    for (const id of Object.keys(expected)) {
        assert.ok(fs.existsSync(path.join(resources, id === 'PKief.material-icon-theme' ? 'app/icon-themes' : 'app/plugins', id, 'extension/package.json')), id);
    }
    for (const name of ['rg.exe','keymapping.node','watcher.node','keytar.node','drivelist.node','crypt32.node']) {
        assert.ok(fs.existsSync(path.join(resources, 'app.asar.unpacked/lib/backend/native', name)), name);
    }
    const git = path.join(resources, 'git/cmd/git.exe');
    assert.match(execFileSync(git, ['--version'], { encoding: 'utf8' }), /2\.56\.1\.windows\.2/);
    for (const file of ['LICENSE','NOTICE.md','theia/LICENSE-EPL','theia/NOTICE.md','THIRD-PARTY.txt']) {
        assert.ok(fs.statSync(path.join(resources, 'licenses', file)).size > 100, file);
    }
    assert.match(read('dist/win-unpacked/resources/app-update.yml'), /repo: Chefo/);
});

test('installer agrees with the Windows updater manifest', async () => {
    const name = 'Chefo-Setup-' + app.version + '-x64.exe';
    const yml = read('dist/latest.yml');
    assert.ok(yml.includes('url: ' + name));
    const hash = crypto.createHash('sha512');
    for await (const chunk of fs.createReadStream(path.join(dist, name))) { hash.update(chunk); }
    assert.ok(yml.includes('sha512: ' + hash.digest('base64')));
    assert.ok(fs.statSync(path.join(dist, name + '.blockmap')).size > 1024);
});
