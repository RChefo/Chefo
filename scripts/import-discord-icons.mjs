// SPDX-License-Identifier: MIT
// Optional maintenance tool. See docs/discord.md for the pinned source directories.
// Render the reference author's vector artboards, avoiding any upsampling of the thumbnails.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { languages } from '../theia-extensions/discord/lib/common/activity.js';

if (!process.argv[2]) { throw Error('Supply the theme source directory described in docs/discord.md'); }
const root = path.resolve(process.argv[2]);
const requireTool = createRequire(path.join(root, 'package.json'));
const pdf = await import(pathToFileURL(requireTool.resolve('pdfjs-dist/legacy/build/pdf.mjs')).href);
const { createCanvas } = requireTool('@napi-rs/canvas');
const base = 'brand/languages/';
const notices = 'discord-assets/licenses/';
fs.mkdirSync(base, { recursive: true });
fs.mkdirSync(notices, { recursive: true });
const ref = '4ea709c2aa7b31f8578c780ed734ceaa1f2455e4';
const ai = fs.readFileSync(path.join(root, 'rpc/assets/icons.ai'));
if (createHash('sha256').update(ai).digest('hex') !== 'dd9e550797c48b1b6a8fd18fdb288cac297bde54e2effad3118febf99524069e') {
    throw Error('Unexpected Illustrator source');
}
const boards = {
    javascript: 7, typescript: 8, html: 9, css: 10, c: 11, cpp: 12, csharp: 13, fsharp: 15,
    python: 16, java: 17, go: 18, rust: 19, dart: 20, kotlin: 21, react: 22, swift: 23,
    php: 24, julia: 25, ruby: 26, coffeescript: 27, powershell: 30, scala: 31, clojure: 32,
    wasm: 35, json: 60, yaml: 61, text: 64, markdown: 65, xml: 66, git: 67, sass: 71,
    vue: 73, docker: 83, lua: 89
};
const aliases = {
    javascriptreact: 'react', typescriptreact: 'react', 'jsx-tags': 'react', wat: 'wasm',
    scss: 'sass', plaintext: 'text', dockerfile: 'docker', dockercompose: 'docker',
    cpp_embedded_latex: 'cpp', 'git-commit': 'git', 'git-rebase': 'git', 'java-properties': 'java',
    jsonc: 'json', jsonl: 'json', juliamarkdown: 'julia', 'markdown-math': 'markdown',
    markdown_latex_combined: 'markdown', xsl: 'xml'
};
const libraries = {
    catppuccin: ['catppuccin/vscode-icons', '1.26.0', 'dist/mocha/icons/'],
    material: ['material-extensions/vscode-material-icon-theme', '5.41.0', 'icons/'],
    'vscode-icons': ['vscode-icons/vscode-icons', '13.0.0', 'icons/']
};
const material = {
    chatagent: 'agent', instructions: 'instructions.clone', 'objective-c': 'objective-c',
    'objective-cpp': 'objective-cpp', prompt: 'prompt', tex: 'tex', bibtex: 'bibtex-style'
};
const vscode = { vb: 'file_type_vb', raku: 'file_type_raku' };
const mocha = {
    shellscript: 'bash', sql: 'database', bat: 'batch', 'cuda-cpp': 'cuda', dotenv: 'env',
    'gradle-build': 'gradle', 'gradle-kotlin-dsl': 'gradle', hlsl: 'shader', ignore: 'vscode-ignore',
    ini: 'config', jade: 'pug', restructuredtext: 'readme', 'search-result': 'search', shaderlab: 'unity'
};
for (const [lib, [, version]] of Object.entries(libraries)) {
    const dir = path.join(root, lib, 'extension');
    if (JSON.parse(fs.readFileSync(path.join(dir, 'package.json'))).version !== version) { throw Error(lib); }
    fs.copyFileSync(path.join(dir, 'LICENSE.txt'), notices + lib + '.txt');
}
fs.copyFileSync(path.join(root, 'rpc/LICENSE'), notices + 'vscode-rpc.txt');
const doc = await pdf.getDocument({ data: new Uint8Array(ai), isEvalSupported: false }).promise;
const index = {};
for (const id of Object.keys(languages)) {
    const mark = aliases[id] || id;
    const board = boards[mark];
    if (board) {
        const file = 'rpc-' + mark + '.png';
        const page = await doc.getPage(board);
        const canvas = createCanvas(1024, 1024);
        const viewport = page.getViewport({ scale: 8 });
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        fs.writeFileSync(base + file, canvas.toBuffer('image/png'));
        index[id] = { file, source: 'https://github.com/ChakornK/vscode-rpc/blob/' + ref + '/assets/icons.ai',
            library: 'vscode-rpc', license: 'MIT', mark, board };
    } else if (id === 'snippets' || id === 'code') {
        const name = id === 'snippets' ? 'code-square' : 'file-earmark-code';
        const file = name + '.svg';
        fs.copyFileSync(path.join(root, 'node_modules/bootstrap-icons/icons', file), base + file);
        fs.copyFileSync(path.join(root, 'node_modules/bootstrap-icons/LICENSE'), notices + 'bootstrap-icons.txt');
        index[id] = { file, source: 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.1/icons/' + file,
            library: 'bootstrap-icons', license: 'MIT', mark: name, color: '#9bcaf1' };
    } else {
        const library = material[id] ? 'material' : vscode[id] ? 'vscode-icons' : 'catppuccin';
        const [repo, version, folder] = libraries[library];
        const name = material[id] || vscode[id] || mocha[id] || id;
        const file = library + '-' + name + '.svg';
        fs.copyFileSync(path.join(root, library, 'extension', folder, name + '.svg'), base + file);
        index[id] = { file, source: 'https://github.com/' + repo + '/releases/tag/v' + version,
            library, license: 'MIT', mark: name, path: folder + name + '.svg' };
    }
}
await doc.destroy();
fs.writeFileSync(base + 'sources.json', JSON.stringify(index, null, 2) + '\n');
