// SPDX-License-Identifier: MIT
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { PassThrough } = require('node:stream');
const { createInterface } = require('node:readline');
const { buildService, service, source, uri } = require('./search-fixture.cjs');
const { CancellationTokenSource } = require('@theia/core');
const fuzzy = require('@theia/core/shared/fuzzy');
const { adaptSearch, buildFilter } = require('../applications/electron/search-build.mjs');
const { createFilter, selectToken } = require('../applications/electron/quick-open.mjs');

let encoded, filter, tree;
before(() => {
    encoded = buildFilter();
    filter = createFilter(encoded);
    buildService();
    tree = fs.mkdtempSync(path.join(tmpdir(), 'chefo-find-'));
    for (const name of ['one/.gitignore','one/.git/ignored.txt','one/src/ALPHA.ts','one/src/alpha.md',
        'one/afile-LPHA.css','one/ignored-alpha.txt','one/src/Kelvin.ts','one/src/雪 alpha.js','two/alpha.ts',
        'one/.config/alpha #%.js','one/src/x-1234.ts','one/src/عربي.ts','two/TEST-β.json']) {
        const file = path.join(tree, name);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, name.endsWith('.gitignore') ? 'ignored-*\n' : '');
    }
});
after(() => { if (tree) { fs.rmSync(tree,{recursive:true,force:true}); } });

async function lines(chunks, token, factory = filter) {
    const input = new PassThrough();
    const reader = createInterface({input: factory(input,[token]), crlfDelay:Infinity});
    const result = [];
    reader.on('line',line=>result.push(line));
    const done = new Promise(resolve=>reader.once('close',()=>resolve(result)));
    for (const chunk of chunks) { input.write(chunk); }
    input.end();
    return done;
}

test('no Wasm host imports, guard on incompatible Theia upgrades', () => {
    const module = new WebAssembly.Module(Buffer.from(encoded, 'base64'));
    assert.deepEqual(WebAssembly.Module.imports(module), []);
    assert.throws(()=>adaptSearch(source.replace('input: ripgrep.stdout,',''),encoded), /Review Quick Open/);
    assert.equal(selectToken(['', '*','a','ab','雪山茶','a'.repeat(129)]),undefined);
});

test('the filter runs, preserves ambiguous inputs and can be disabled', async () => {
    const data = Buffer.from('wrong\nAxBYc\n雪\nabc\nwrong\n');
    if (selectToken(['abc'])) {
        assert.deepEqual(await lines([data],'abc'), ['AxBYc','雪','abc']);
    }
    const prior = process.env.CHEFO_DISABLE_RUST_SEARCH;
    try {
        process.env.CHEFO_DISABLE_RUST_SEARCH='1';
        assert.deepEqual(await lines([data],'abc'),['wrong','AxBYc','雪','abc','wrong']);
    } finally {
        if (prior === undefined) { delete process.env.CHEFO_DISABLE_RUST_SEARCH; }
        else { process.env.CHEFO_DISABLE_RUST_SEARCH=prior; }
    }
    const native = process.env.CHEFO_DISABLE_NATIVE_SEARCH;
    try {
        // Force the Wasm loader when testing a malformed Wasm module.
        process.env.CHEFO_DISABLE_NATIVE_SEARCH='1';
        assert.deepEqual(await lines([data],'abc',createFilter('invalid')),['wrong','AxBYc','雪','abc','wrong']);
    } finally {
        if (native === undefined) { delete process.env.CHEFO_DISABLE_NATIVE_SEARCH; }
        else { process.env.CHEFO_DISABLE_NATIVE_SEARCH=native; }
    }
});

test('every byte boundary, CR/LF, UTF-8, long chunks and incomplete last line', async () => {
    const block = Buffer.from('skip\nxA0BC\n🌲abc.ts\nab\rABC\nx\r\nabc\r\nother\nabc');
    for (let i=0; i<=block.length; i++) {
        const result = await lines([block.subarray(0,i),block.subarray(i)], 'abc');
        assert.deepEqual(result.filter(x=>/abc|a0bc/i.test(x)), ['xA0BC','🌲abc.ts','ABC','abc','abc']);
    }
    const prefix = 'x'.repeat(80000)+'a';
    assert.deepEqual(await lines([Buffer.from(prefix),Buffer.from('bc\nabc')],'abc'), [prefix+'bc','abc']);
});

test('seeded differential checks against upstream fuzzy matching', async () => {
    let state = 43112;
    const next = n => ((state = (Math.imul(1664525,state)+1013904223) >>> 0) % n);
    const alphabet = 'aAbBcCXxyz789_-./ #K雪';
    const make = length=>Array.from({length},()=>alphabet[next(alphabet.length)]).join('');
    const names = Array.from({length:3000},()=>make(5+next(48)));
    const data = Buffer.from(names.join('\n')+'\n');
    for (const query of ['aaa','abc','a_bc','b#c','x-y','x.z','a/b','xyz','789','kbc','xxx']) {
        const chunks = [];
        for (let i=0; i<data.length;) {
            const end = i+1+next(65536);
            chunks.push(data.subarray(i,end));
            i=end;
        }
        const accepts = line=>line.toLocaleLowerCase().includes(query) || fuzzy.test(query,line);
        assert.deepEqual((await lines(chunks,query)).filter(accepts), names.filter(accepts));
    }
});

test('real ripgrep, concurrent roots, URI conversion, globs, limits and cancellation', async () => {
    const rootUris = ['one','two'].map(name=>uri(path.join(tree,name)));
    const original = service('theia');
    const candidate = service('rust');
    const scenarios = [['alpha',{}],['alpha',{fuzzyMatch:false}],['alpha',{useGitIgnore:false}],
        ['alpha',{excludePatterns:['**/*.ts']}],['alpha',{includePatterns:['**/*.md']}],
        ['alpha',{rootOptions:{[rootUris[0]]:{excludePatterns:['**/*.ts']}}}],
        ['src/alpha',{}],['alpha src',{}],['  \t ALPHA ',{}],['kelvin',{}],['aLp',{}],['1234',{}],
        ['عربي',{}],['TEST-β',{}],['.config',{}],['none',{}],['*',{}],['',{}]];
    const run = async ([query, extra]) => {
        const opts = {rootUris,...extra};
        const a = await original.find(query, structuredClone(opts));
        const b = await candidate.find(query, structuredClone(opts));
        // rg runs in parallel and can enumerate the same files in a different order.
        assert.deepEqual(b.slice().sort(),a.slice().sort(),query);
        if (query==='alpha') {
            assert.ok(b.length);
            const fuzzyAt = b.findIndex(x=>x.endsWith('LPHA.css'));
            if (fuzzyAt>=0) { assert.equal(fuzzyAt,b.length-1); }
        }
    };
    for (let i=0;i<scenarios.length;i+=3) { await Promise.all(scenarios.slice(i,i+3).map(run)); }
    assert.equal((await candidate.find('alpha',{rootUris,limit:1})).length,1);
    const cancellation = new CancellationTokenSource();
    const pending = candidate.find('alpha',{rootUris},cancellation.token);
    cancellation.cancel();
    assert.deepEqual(await pending,[]);
    cancellation.dispose();
});
