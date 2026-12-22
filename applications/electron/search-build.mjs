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
        // Patch only the pinned local disk implementation. Keep providers
        // contributed by extensions and remote workspaces untouched.
        build.onLoad({ filter: /[\\/]@theia[\\/]filesystem[\\/]lib[\\/]node[\\/]disk-file-system-provider\.js$/ }, ({path: file}) => {
            const contents = fs.readFileSync(file, 'utf8');
            const method = '    async readdir(resource) {';
            if (contents.split(method).length !== 2) { throw Error('Review the local disk adapter'); }
            const adapter = JSON.stringify(path.resolve(import.meta.dirname, 'directory.mjs'));
            return {contents: 'import { readDisk } from ' + adapter + ';\n' + contents.replace(method, method +
                '\n        const batch = await readDisk(this, resource); if (batch) { return batch; }'), loader:'js'};
        });
        // Exercise the supported in-process Parcel backend independently from
        // other no-cluster services. Production keeps watcher fault isolation.
        build.onLoad({ filter: /[\\/]@theia[\\/]filesystem[\\/]lib[\\/]node[\\/]filesystem-backend-module\.js$/ }, ({path: file}) => {
            const contents = fs.readFileSync(file, 'utf8');
            const flag = "process.argv.includes('--no-cluster')";
            if (contents.split(flag).length !== 2) { throw Error('Review the watcher experiment'); }
            return {contents: contents.replace(flag, "process.env.CHEFO_INLINE_WATCHER === '1' || " + flag), loader:'js'};
        });
        let encoded;
        build.onStart(()=>{ encoded = buildFilter(); });
        build.onLoad({ filter: /[\\/]@theia[\\/]search-in-workspace[\\/]lib[\\/]node[\\/]ripgrep-search-in-workspace-server\.js$/ }, ({ path: file }) => {
            let contents = fs.readFileSync(file,'utf8');
            for (const [from,to] of [
                ["let databuf = '';", "let databuf = ''; const decoder = new StringDecoder('utf8');"],
                ['databuf += chunk;', "databuf += typeof chunk === 'string' ? chunk : decoder.write(chunk);"],
                ['const lineInBytes = Buffer.from(lineText);','const offset = chefoOffsets(lineText, data.submatches.length);'],
                ['lineInBytes.slice(0, submatch.start).toString().length','offset(submatch.start)']
            ]) {
                if (contents.split(from).length !== 2) { throw Error('Review the search offset adapter'); }
                contents = contents.replace(from,to);
            }
            const adapter = JSON.stringify(path.resolve(import.meta.dirname, 'search-offsets.mjs'));
            return {contents: `import { StringDecoder } from 'node:string_decoder';
                import { offsetFactory } from ${adapter};
                const chefoOffsets = offsetFactory(${JSON.stringify(encoded)});\n${contents}`, loader:'js'};
        });
        build.onLoad({ filter: /[\\/]@theia[\\/]file-search[\\/]lib[\\/]node[\\/]file-search-service-impl\.js$/ }, ({ path: file }) =>
            ({ contents: adaptSearch(fs.readFileSync(file, 'utf8'), encoded), loader: 'js',
                watchFiles: [path.join(root, 'rust/quick-open/src/lib.rs')] }));
    }
};
