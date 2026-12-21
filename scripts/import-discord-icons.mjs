// SPDX-License-Identifier: MIT
// Maintainer tool. Normal builds use the checked-in SVGs and need no network.
import fs from 'node:fs';
import path from 'node:path';
import { languages } from '../theia-extensions/discord/lib/common/activity.js';
const modules = process.argv[2];
if (!modules) { throw Error('Pass a node_modules directory containing the pinned sources in docs/discord.md'); }
const output = 'brand/languages/';
const notices = 'discord-assets/licenses/';
fs.mkdirSync(output, { recursive: true });
fs.mkdirSync(notices, { recursive: true });
const versions = { devicon: '2.18.0', 'simple-icons': '16.41.0', 'bootstrap-icons': '1.13.1' };
for (const [lib, expected] of Object.entries(versions)) {
    const dir = path.join(modules, lib);
    if (JSON.parse(fs.readFileSync(path.join(dir, 'package.json'))).version !== expected) { throw Error(lib); }
    fs.copyFileSync(path.join(dir, lib === 'simple-icons' ? 'LICENSE.md' : 'LICENSE'), notices + lib + '.txt');
}
fs.copyFileSync(path.join(modules, 'simple-icons/DISCLAIMER.md'), notices + 'simple-icons-disclaimer.md');
const camelia = 'https://raw.githubusercontent.com/Raku/mu/955caf36c4387c2f39cff15552f7f69bca47f6d4/misc/camelia';
async function download(url, dest) {
    const response = await fetch(url);
    if (!response.ok) { throw Error(url); }
    fs.writeFileSync(dest, Buffer.from(await response.arrayBuffer()));
}
await download(camelia + '.txt', notices + 'camelia.txt');
await download(camelia + '.svg', output + 'camelia.svg');
await download('https://raw.githubusercontent.com/spdx/license-list-data/main/text/Artistic-2.0.txt', notices + 'Artistic-2.0.txt');
const formats = {
    sql: 'filetype-sql', bat: 'terminal', chatagent: 'chat-square-text', diff: 'file-earmark-diff',
    hlsl: 'file-earmark-code', ignore: 'file-earmark-minus', ini: 'gear',
    instructions: 'file-earmark-text', log: 'journal-text', makefile: 'tools',
    prompt: 'chat-left-text', properties: 'sliders', restructuredtext: 'file-earmark-richtext',
    'search-result': 'search', snippets: 'code-square', plaintext: 'filetype-txt', code: 'file-earmark-code'
};
const aliases = {
    cpp: 'cplusplus', html: 'html5', scss: 'sass', shellscript: 'bash', vue: 'vuejs', dockerfile: 'docker',
    javascriptreact: 'react', typescriptreact: 'react', bibtex: 'tex', cpp_embedded_latex: 'cplusplus',
    dockercompose: 'docker', 'git-commit': 'git', 'git-rebase': 'git', 'gradle-build': 'gradle',
    'gradle-kotlin-dsl': 'gradle', jade: 'pug', 'java-properties': 'java', jsonc: 'json', jsonl: 'json',
    'jsx-tags': 'react', juliamarkdown: 'julia', 'markdown-math': 'markdown', markdown_latex_combined: 'markdown',
    'objective-c': 'objectivec', 'objective-cpp': 'cplusplus', razor: 'dotnetcore', shaderlab: 'unity',
    vb: 'visualbasic', wat: 'wasm', xsl: 'xml'
};
const simple = JSON.parse(fs.readFileSync(path.join(modules, 'simple-icons/data/simple-icons.json')));
const index = {};
for (const id of Object.keys(languages)) {
    const technology = aliases[id] || id;
    if (id === 'dotenv') {
        const base = 'https://raw.githubusercontent.com/motdotla/dotenv/40e75440337d1de2345dc8326d6108331f583fd8/';
        await download(base + 'dotenv.svg', output + 'dotenv.svg');
        await download(base + 'LICENSE', notices + 'dotenv.txt');
        index[id] = { file: 'dotenv.svg', source: base + 'dotenv.svg', library: 'dotenv', license: 'BSD-2-Clause', mark: '.env' };
        continue;
    }
    if (id === 'raku') {
        index[id] = { file: 'camelia.svg', source: camelia + '.svg', library: 'Raku', license: 'Artistic-2.0', mark: 'Camelia' };
        continue;
    }
    let library = 'devicon', license = 'MIT', mark = technology;
    let variant = technology === 'less' ? 'plain-wordmark' : technology === 'objectivec' ? 'plain' : 'original';
    let sourceFile = 'icons/' + technology + '/' + technology + '-' + variant + '.svg';
    let color, origin;
    if (formats[id]) {
        library = 'bootstrap-icons';
        mark = formats[id];
        sourceFile = 'icons/' + mark + '.svg';
    } else if (id === 'cuda-cpp') {
        library = 'simple-icons';
        license = 'CC0-1.0';
        mark = 'nvidia';
        const info = simple.find(icon => icon.slug === mark);
        origin = info.source;
        color = '#' + info.hex;
        sourceFile = 'icons/' + mark + '.svg';
    }
    const file = path.basename(sourceFile);
    fs.copyFileSync(path.join(modules, library, sourceFile), output + file);
    index[id] = { file, source: 'https://cdn.jsdelivr.net/npm/' + library + '@' + versions[library] + '/' + sourceFile,
        library, license, mark, color, origin };
}
fs.writeFileSync(output + 'sources.json', JSON.stringify(index, null, 2) + '\n');
