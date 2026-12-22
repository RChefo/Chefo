// SPDX-License-Identifier: MIT
let engine;
let services;
module.exports = function changedFiles(bytes) {
    if (Array.isArray(bytes)) {
        if (!bytes.length) { return 0; }
        if (bytes.length === 1) { return changedFiles(bytes[0]); }
        if (process.env.CHEFO_NATIVE_DIR && services !== false &&
            process.env.CHEFO_DISABLE_NATIVE_GIT !== '1' && process.env.CHEFO_DISABLE_RUST_GIT !== '1' &&
            process.env.CHEFO_DISABLE_GIT_BLOCKS !== '1') {
            try {
                services ??= require(require('node:path').join(process.env.CHEFO_NATIVE_DIR,'chefo_services.node'));
                if (services.statusBlocks) { return services.statusBlocks(bytes); }
            } catch { /* Continue through the original single-buffer implementation. */ }
        }
        return changedFiles(Buffer.concat(bytes));
    }
    const fallback = () => bytes.toString().split(/\r\n|\r|\n/g).length - 1;
    if (bytes.length < 8192 || process.env.CHEFO_DISABLE_RUST_GIT === '1') { return fallback(); }
    if (services!==false && process.env.CHEFO_NATIVE_DIR && process.env.CHEFO_DISABLE_NATIVE_GIT!=='1') {
        try {
            services ??= require(require('node:path').join(process.env.CHEFO_NATIVE_DIR,'chefo_services.node'));
            return services.statusCount(bytes);
        } catch { services=false; }
    }
    try {
        if (!engine) {
            const binary = require('node:fs').readFileSync(require('node:path').join(__dirname,'chefo.wasm'));
            const wasm = new WebAssembly.Instance(new WebAssembly.Module(binary)).exports;
            engine = { lines:wasm.lines, block:Buffer.from(wasm.memory.buffer,wasm.buffer(),65536) };
        }
        let n = 0;
        for (let pos = 0; pos < bytes.length; pos += engine.block.length) {
            const len = bytes.copy(engine.block,0,pos,pos+engine.block.length);
            n += engine.lines(len, pos>0 && bytes[pos-1]===13);
        }
        return n;
    } catch { return fallback(); }
};
