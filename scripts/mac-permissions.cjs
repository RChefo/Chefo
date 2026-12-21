// SPDX-License-Identifier: MIT
const fs=require('node:fs');
const path=require('node:path');
function permissions(resources) {
    for(const f of fs.readdirSync(resources,{recursive:true})) {
        if (/\/(?:chefo-helper|java|javac|jspawnhelper|ruff|rust-analyzer|lua-language-server|lemminx[^/]*|shfmt|vscgo|gopls|rustfmt|go|gofmt|clangd|rg)$/.test(f)) {
            const target=path.join(resources,f);
            if(fs.statSync(target).isFile())fs.chmodSync(target,0o755);
        }
    }
}
module.exports = context=>permissions(path.join(context.appOutDir,'Chefo.app','Contents','Resources'));
module.exports.permissions=permissions;
