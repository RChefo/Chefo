// SPDX-License-Identifier: MIT
// Each group runs in a fresh, isolated Electron profile.
module.exports = catalog => {
    const groups = [
        'go python shellscript lua go.asm go.mod go.work go.sum gotmpl',
        'javascript typescript javascriptreact typescriptreact svelte css scss less vue',
        'java html xml svg xsl dtd rnc dockerfile dockercompose',
        'c cpp objective-c objective-cpp cuda-cpp yaml rust toml markdown'
    ].map(s => s.split(' '));
    const assigned = new Set(groups.flat());
    for (const id of catalog) {
        if (!assigned.has(id)) { groups.reduce((a,b) => a.length <= b.length ? a : b).push(id); }
    }
    return groups;
};
