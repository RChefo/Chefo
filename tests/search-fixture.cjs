// SPDX-License-Identifier: MIT
require('reflect-metadata');
const fs = require('node:fs');
const path = require('node:path');
const { FileUri } = require('@theia/core/lib/common/file-uri');
const { FileSearchServiceImpl } = require('@theia/file-search/lib/node/file-search-service-impl');
const { adaptSearch, wasm } = require('../applications/electron/search-build.mjs');
const { selectToken } = require('../applications/electron/quick-open.mjs');
const file = require.resolve('@theia/file-search/lib/node/file-search-service-impl');
const source = fs.readFileSync(file, 'utf8');

// Load the production adapter with the real installed Theia implementation.
function buildService() {
    const output = path.resolve('artifacts/search-service.cjs');
    require('esbuild').buildSync({
        stdin: { contents: adaptSearch(source, fs.readFileSync(wasm).toString('base64')), resolveDir: path.dirname(file) },
        platform: 'node', bundle: true, packages: 'external', outfile: output
    });
}

// JS-only control. Skip URI conversion for nonmatches with an allocation-light
// subsequence check, keeping Unicode and locale handling upstream.
class JsControl extends FileSearchServiceImpl {
    find(query, options, token) {
        this.word = selectToken((process.platform === 'win32' ? query.replaceAll('/', '\\') : query)
            .toLocaleLowerCase().trim().split(/\s+/));
        return super.find(query, options, token);
    }
    doFind(root, options, accept, token) {
        const word = this.word;
        if (!word) { return super.doFind(root, options, accept, token); }
        return super.doFind(root, options, candidate => {
            if (/[^\x00-\x7F]/.test(candidate)) { return accept(candidate); }
            const line = candidate.toLowerCase();
            let pos = 0;
            for (let i = 0; i < word.length; i++) {
                pos = line.indexOf(word[i], pos) + 1;
                if (!pos) { return; }
            }
            accept(candidate);
        }, token);
    }
}

function service(mode) {
    const Impl = mode === 'theia' ? FileSearchServiceImpl : mode === 'js' ? JsControl :
        require('../artifacts/search-service.cjs').FileSearchServiceImpl;
    const instance = new Impl({ error: (...args) => { throw Error(args.join(' ')); }, warn: console.warn });
    instance.bundledResourceProvider = { resolveExternalPath: async resource => resource };
    return instance;
}
const uri = file => FileUri.create(path.resolve(file)).toString();
module.exports = { buildService, service, uri, source };
