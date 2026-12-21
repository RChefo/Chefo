// SPDX-License-Identifier: MIT
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');
const pins = require('../configs/language-tools.json');
const app = require('../applications/electron/package.json');
const prefs = app.theia.frontend.config.preferences;
const dist = process.env.CHEFO_DIST || path.resolve('applications/electron/dist');
const resources = path.join(dist,'win-unpacked/resources');
const root = path.join(resources,'app/language-tools');
const read = file => JSON.parse(fs.readFileSync(file));
const digest = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

test('Bundled code service versions, notices and integrity match the source pins', () => {
    for (const [id, pin] of Object.entries(pins)) {
        assert.equal(digest(path.join('vendor/language-cache',path.basename(pin.url))),pin.sha256,id);
        if (!pin.url.endsWith('.vsix')) { continue; }
        const dir = path.join(root,id,'extension');
        const pkg = read(path.join(dir,'package.json'));
        assert.equal(pkg.version,pin.version,id);
        assert.equal((pkg.publisher+'.'+pkg.name).toLowerCase(),id.toLowerCase());
        assert.ok(fs.existsSync(path.join(root,id,'extension.vsixmanifest')),id);
        const extra = {'mads-hartmann.bash-ide-vscode':'bash','svelte.svelte-vscode':'svelte'}[id];
        assert.ok(extra ? fs.existsSync(path.join(resources,'licenses/languages',extra+'.txt')) :
            fs.readdirSync(dir).some(n=>/^license/i.test(n)), id);
    }
    assert.equal(fs.readdirSync(root).length,Object.values(pins).filter(v=>v.url.endsWith('.vsix')).length+1);
    for (const bin of ['go/bin/go.exe','rustfmt/bin/rustfmt.exe','go/bin/gofmt.exe','bin/gopls.exe','bin/shfmt.exe','clangd_'+pins.clangd.version+'/bin/clangd.exe']) {
        assert.equal(digest(path.join(resources,'native',bin)),digest(path.join('vendor/native',bin)),bin);
    }
    assert.ok(fs.readFileSync(path.join(resources,'native/gopls-notices.txt'),'utf8').includes('golang.org/x/tools/gopls'));
});
test('Chefo adapter and its locked runtime dependencies survive Windows packaging', () => {
    const plugin = path.join(root,'chefo.language-tools');
    assert.ok(fs.existsSync(path.join(plugin,'extension.vsixmanifest')));
    const dir = path.join(plugin,'extension');
    const pkg = read(path.join(dir,'package.json'));
    assert.equal(pkg.version,app.version);
    assert.equal(digest(path.join(dir,'index.js')),digest('tools/languages/index.js'));
    assert.ok(fs.statSync(path.join(dir,'THIRD-PARTY.txt')).size > 10000);
    for (const [name,version] of Object.entries(pkg.dependencies)) {
        const installed = read(path.join(dir,'node_modules',name,'package.json'));
        assert.equal(installed.version,version,name);
    }
});
test('Formatter priorities and opt-out preferences are registered as defaults only', () => {
    for (const feature of ['formatOnSave','formatOnPaste','formatOnType','suggestOnTriggerCharacters']) {
        assert.equal(prefs['editor.'+feature],true);
    }
    assert.equal(prefs['basedpyright.importStrategy'],'useBundled');
    assert.equal(prefs['go.showWelcome'],false);
    assert.equal(prefs.gopls['ui.diagnostic.staticcheck'],true);
    assert.equal(prefs['eslint.format.enable'],false);
    assert.equal(prefs['[javascript]']['editor.defaultFormatter'],'esbenp.prettier-vscode');
    assert.equal(prefs['[python]']['editor.defaultFormatter'],'charliermarsh.ruff');
    for (const [key,value] of Object.entries(prefs)) {
        if (key.startsWith('[')) {
            const provider = value['editor.defaultFormatter'];
            assert.ok([root, path.join(resources,'app/plugins')].some(dir =>
                fs.existsSync(path.join(dir,provider,'extension/package.json'))),key);
        }
    }
    for (const id of ['instructions', 'prompt', 'chatagent']) {
        assert.equal(prefs['[' + id + ']']['editor.defaultFormatter'], 'esbenp.prettier-vscode');
    }
    assert.equal(prefs['[snippets]']['editor.defaultFormatter'],'vscode.json-language-features');
    const props = require('../tools/languages/package.json').contributes.configuration.properties;
    for (const key of ['javascriptLint','phpSyntax','phpFormat','sqlFormat','dockerfile','pugFormat','graphqlSyntax']) {
        const p = props['chefo.languages.'+key];
        assert.equal(p.default,true);
        assert.equal(p.scope,'resource');
    }
});
test('All advertised language ids are partitioned once', () => {
    const languages = new Set(['plaintext']);
    for (const base of [path.join(resources,'app/plugins'),root]) {
        for (const name of fs.readdirSync(base)) {
            const f = path.join(base,name,'extension/package.json');
            if (fs.existsSync(f)) {
                for (const {id} of read(f).contributes?.languages || []) { if (id) { languages.add(id); } }
            }
        }
    }
    assert.equal(languages.size,93);
    const partitions = require('./language-shards.cjs')([...languages]);
    assert.deepEqual(partitions.flat().sort(),[...languages].sort());
});
test('Theia handles empty signature results without dereferencing a missing overload', async () => {
    const { productCopy } = await import('../applications/electron/product-build.mjs');
    const file = require.resolve('@theia/plugin-ext/lib/plugin/languages/signature.js');
    let load;
    productCopy.setup({ onLoad({filter}, callback) { if (filter.test(file)) { load = callback; } } });
    assert.ok(load);
    const { contents } = await load({path:file});
    assert.ok(contents.includes('if (!value?.signatures?.length)'));
    assert.ok(contents.includes('if (!value.signatures[value.activeSignature])'));
    assert.ok(contents.includes('signatures[activeSignature]?.activeParameter'));
});
