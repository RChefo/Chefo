// SPDX-License-Identifier: MIT
// Exercise Theia's actual active plugin theme and the browser's computed CSS, not a
// duplicate file matcher. The only expected-value source is the upstream manifest.
module.exports = async function auditIcons(page, data) {
    return page.evaluate(async doc => {
        const theme = window.icons.getCurrent();
        const base = new theme.packageRootUri.constructor('file:///C:/ChefoIconCheck/');
        const result = { total: 0, groups: {}, failed: [] };
        const root = document.createElement('div');
        root.style.cssText = 'position:fixed;top:0;left:-500px;visibility:hidden';
        document.body.append(root);
        const groups = ['fileNames', 'fileExtensions', 'folderNames', 'folderNamesExpanded', 'languageIds', 'rootFolderNames', 'rootFolderNamesExpanded'];
        for (const [mode, maps] of [['dark',doc],['light',doc.light],['hc',doc.highContrast]]) {
            if (!maps) { continue; }
            root.className = 'theia-' + mode;
            for (const group of groups) {
                const cases = Object.entries(maps[group] || {});
                result.groups[mode + '.' + group] = cases.length;
                for (let i=0; i<cases.length; i+=250) {
                    const rows = [];
                    for (const [key, id] of cases.slice(i,i+250)) {
                        const folder = /folder/i.test(group);
                        const name = group === 'fileExtensions' ? 'chefo-probe.' + key : key;
                        const uri = base.resolve(name);
                        const node = document.createElement('span');
                        const target = folder ? { name: uri.path.base, uri, fileStat: { isDirectory: true, isFile: false, isSymbolicLink: false, resource: uri, name: uri.path.base },
                            expanded: group.endsWith('Expanded'), parent: group.startsWith('root') ? {id:'WorkspaceNodeId',children:[]} : undefined } : uri;
                        node.className = group === 'languageIds' ? theme.fileIcon + ' ' + theme.languageIcon(key) : theme.getIcon(target);
                        root.append(node);
                        rows.push({ key, node, expected: doc.iconDefinitions[id]?.iconPath?.split('/').at(-1) });
                    }
                    for (const {key, node, expected} of rows) {
                        result.total++;
                        const actual = decodeURIComponent(getComputedStyle(node, '::before').backgroundImage).split('/').at(-1).replace(/"\\?\)$/, '');
                        if (!expected || actual !== expected) { result.failed.push({ mode, group, key, expected, actual, classes: node.className }); }
                    }
                    root.replaceChildren();
                    // Let the workbench handle messages between synthetic batches.
                    await new Promise(resolve=>setTimeout(resolve,0));
                }
            }
        }
        root.remove();
        const images = Object.entries(doc.iconDefinitions);
        result.definitions = images.length;
        result.decoded = 0;
        await Promise.all(Array.from({length:8}, async () => {
            while (images.length) {
                const [key, value] = images.pop();
                const img = new Image();
                img.src = theme.toCSSUrl(value.iconPath).slice(5,-2);
                try {
                    await img.decode();
                    if (!img.naturalWidth || !img.naturalHeight) { throw Error('No visible size'); }
                    result.decoded++;
                } catch { result.failed.push({group:'image',key,expected:value.iconPath}); }
            }
        }));
        return result;
    }, data);
}
