// SPDX-License-Identifier: MIT
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '../..');
export const wasm = path.join(root, 'artifacts/rust/wasm32-unknown-unknown/release/chefo_quick_open.wasm');
export function buildFilter() {
    execFileSync('cargo', ['build', '--locked', '--offline', '--manifest-path', 'rust/quick-open/Cargo.toml',
        '--release', '--target', 'wasm32-unknown-unknown', '--target-dir', 'artifacts/rust'], { cwd: root, stdio: 'inherit' });
    return fs.readFileSync(wasm).toString('base64');
}

// Adapt only the input to readline. Keep the pinned upstream search, options,
// process lifecycle, URI construction and ranking as the source of truth.
export function adaptSearch(source, encoded) {
    const changes = [
        ['}, token);', '}, token, patterns);'],
        ['async doFind(rootUri, options, accept, token) {', 'async doFind(rootUri, options, accept, token, patterns) {'],
        ['input: ripgrep.stdout,', 'input: chefoFilter(ripgrep.stdout, patterns),']
    ];
    for (const [before, after] of changes) {
        if (source.split(before).length !== 2) { throw Error('Review Quick Open adapter against the installed Theia version'); }
        source = source.replace(before, after);
    }
    const adapter = JSON.stringify(path.resolve(import.meta.dirname, 'quick-open.mjs'));
    return `import { createFilter } from ${adapter};\nconst chefoFilter = createFilter(${JSON.stringify(encoded)});\n${source}`;
}

export const quickOpen = {
    name: 'chefo-quick-open',
    setup(build) {
        build.onLoad({ filter: /[\\/]@theia[\\/]file-search[\\/]lib[\\/]node[\\/]file-search-service-impl\.js$/ }, ({ path: file }) =>
            ({ contents: adaptSearch(fs.readFileSync(file, 'utf8'), buildFilter()), loader: 'js',
                watchFiles: [path.join(root, 'rust/quick-open/src/lib.rs')] }));
    }
};
