// SPDX-License-Identifier: MIT
import fs from 'node:fs';
import path from 'node:path';

// Long changelogs otherwise start collapsed, hiding both consent actions.
// Keep the full text, normal disclosure control and unrelated toast behavior.
export function expandUpdateOffers(source) {
    const start = source.indexOf('    showMessage(plainMessage) {');
    const end = source.indexOf('this.notifications.set(messageId, notification);',start);
    const target = 'const collapsed = expandable;';
    const body = source.slice(start,end);
    if (start < 0 || end < 0 || body.split(target).length !== 2) {
        throw Error('Review the Theia update notification adapter');
    }
    return source.slice(0,start) + body.replace(target,
        "const collapsed = expandable && !(actions.length === 2 && actions[0] === 'Update Now' && actions[1] === 'Later' && plainMessage.text.startsWith('Chefo ') && plainMessage.text.includes(' is available.\\n'));")
        + source.slice(end);
}

// Product text and theme picker fixes. Never rewrite internal IDs, APIs or license headers.
export const productCopy = {
    name: 'chefo-copy',
    setup(build) {
        build.onLoad({ filter: /[\\/]@theia[\\/]messages[\\/]lib[\\/]browser[\\/]notifications-manager\.js$/ }, async ({path: file}) => ({
            contents: expandUpdateOffers(await fs.promises.readFile(file,'utf8')), loader:'js'
        }));
        // An LSP can legitimately return no signatures, for example when the user
        // types '(' before an expression. Do not index a missing active overload.
        build.onLoad({ filter: /[\\/]@theia[\\/]plugin-ext[\\/]lib[\\/]plugin[\\/]languages[\\/]signature\.js$/ }, async ({ path: file }) => {
            const source = await fs.promises.readFile(file, 'utf8');
            if (!source.includes('value.signatures[value.activeSignature].activeParameter')) {
                throw new Error('Review the Theia signature help adapter before updating.');
            }
            const contents = source.replace('if (!value) {', 'if (!value?.signatures?.length) {')
                .replace('value.activeParameter = value.signatures', 'if (!value.signatures[value.activeSignature]) { value.activeSignature = 0; }\n        value.activeParameter = value.signatures')
                .replace('revivedSignatureHelp.signatures[activeSignature].activeParameter',
                    'revivedSignatureHelp.signatures[activeSignature]?.activeParameter');
            return { contents, loader: 'js' };
        });
        // Keep translation keys and framework references intact.
        build.onLoad({ filter: /[\\/]@theia[\\/]core[\\/]i18n[\\/]nls.*\.json$/ }, async ({ path: file }) => {
            const source = await fs.promises.readFile(file, 'utf8');
            const contents = JSON.stringify(JSON.parse(source, (key, value) =>
                typeof value === 'string' && ['mdDescription', 'TheiaIDE', 'description'].includes(key)
                    ? value.replaceAll(/Theia IDE(?! documentation)/g, 'Chefo') : value));
            return { contents, loader: 'json' };
        });
        // Theia 1.78.0 can emit empty item lists while filtering either picker.
        // Cancel any pending preview so that it cannot undo a selection or Escape.
        build.onLoad({ filter: /[\\/]@theia[\\/]core[\\/]lib[\\/]browser[\\/]common-frontend-contribution\.js$/ }, async ({ path: file }) => {
            const source = await fs.promises.readFile(file, 'utf8');
            const preview = 'previewTheme(activeItems[0].id, false);';
            if (source.split(preview).length !== 3) {
                throw new Error('Review the two theme picker handlers for this version of Theia.');
            }
            const contents = source
                .replaceAll(preview, 'previewTheme.cancel(); if (activeItems[0]) { ' + preview + ' }')
                .replaceAll('resetTo = undefined;', 'if (!selectedItems[0]) { return; } previewTheme.cancel(); resetTo = undefined;')
                .replaceAll('if (resetTo) {', 'previewTheme.cancel(); if (resetTo) {');
            return { contents, loader: 'js' };
        });

        build.onLoad({ filter: /[\\/]@theia[\\/].*[\\/](electron-main-menu-factory|workspace-trust-dialog|workspace-trust-service|ai-ide-preferences|debug-session|llamafile-preferences|ai-allow-all-mode-chat-banner|browser-clipboard-service)\.js$/ }, async ({ path: file }) => {
            const source = await fs.promises.readFile(file, 'utf8');
            const contents = source.replaceAll("Learn more about Theia's Workspace Trust", 'Learn more about Workspace Trust')
                .replaceAll("label: 'Theia',", "label: 'Chefo',")
                .replaceAll('Theia IDE.', 'Chefo.')
                .replaceAll("'Theia IDE'", "'Chefo'")
                .replaceAll('Theia AI Allow-All Mode', 'Chefo AI Allow-All Mode')
                .replaceAll('reload Theia.', 'reload Chefo.');
            return { contents, loader: 'js' };
        });
    }
};

// Collect the license text of dependencies actually selected by the bundler.
export function notices(results) {
    const dirs = new Set();
    for (const { metafile } of results) {
        for (const input of Object.keys(metafile.inputs)) {
            const match = input.replaceAll('\\', '/').match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)/);
            if (match) { dirs.add(match[1]); }
        }
    }
    const entries = new Map();
    for (const dir of dirs) {
        const manifest = path.join(dir, 'package.json');
        if (!fs.existsSync(manifest)) { continue; }
        const pkg = JSON.parse(fs.readFileSync(manifest));
        const id = pkg.name + '@' + pkg.version;
        const license = pkg.license?.type ?? pkg.license ?? '';
        const files = fs.readdirSync(dir, { withFileTypes: true })
            .filter(f => f.isFile() && /^(licen[cs]e|notice|copying|copyright|thirdpartynotices)([-.].*)?$/i.test(f.name))
            .map(f => fs.readFileSync(path.join(dir, f.name), 'utf8'));
        entries.set(id, [id, license, 'https://www.npmjs.com/package/' + pkg.name + '/v/' + pkg.version, ...files].join('\n'));
    }
    if (!entries.has('@theia/core@1.78.0')) { throw new Error('Missing Theia license metadata'); }
    fs.writeFileSync('../../licenses/THIRD-PARTY.txt', [...entries.values()].sort().join('\n\n' + '='.repeat(72) + '\n\n'));
    console.log('Collected notices for', entries.size, 'packages');
}
