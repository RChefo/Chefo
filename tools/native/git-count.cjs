// SPDX-License-Identifier: MIT
let engine;
module.exports = function changedFiles(bytes) {
    const fallback = () => bytes.toString().split(/\r\n|\r|\n/g).length - 1;
    if (bytes.length < 8192 || process.env.CHEFO_DISABLE_RUST_GIT === '1') { return fallback(); }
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
