// SPDX-License-Identifier: MIT
// rg uses UTF-8 bytes, Monaco uses UTF-16 columns. Avoid decoding each
// overlapping prefix. Keep any cached bytes local to one synchronous row.
export function offsetFactory(encoded) {
    let wasm;
    let disabled = false;
    let epoch = 0;
    return function offsets(text, count) {
        if (!disabled && count >= 8 && text.length >= 256 && text.length <= 65536 &&
            process.env.CHEFO_DISABLE_RUST_OFFSETS !== '1') {
            try {
                wasm ??= new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(encoded, 'base64'))).exports;
                // Each row is fully consumed before the next one. No callbacks
                // into Theia run between offsets except at the final result limit.
                const bytes = Buffer.from(wasm.memory.buffer,wasm.buffer(),65536);
                const row = ++epoch;
                const n = bytes.write(text, 'utf8');
                if (n === Buffer.byteLength(text)) {
                    let pos = 0, index = 0;
                    return end => {
                        if (row !== epoch || end < pos || end > n || (end<n && (bytes[end]&0xc0)===0x80)) {
                            return Buffer.from(text).subarray(0,end).toString().length;
                        }
                        index += wasm.utf16(pos,end);
                        pos = end;
                        return index;
                    };
                }
            } catch { disabled=true; }
        }
        const bytes = Buffer.from(text);
        let pos = 0, index = 0;
        return end => {
            if (end < pos || end > bytes.length || (end < bytes.length && (bytes[end]&0xc0)===0x80)) {
                return bytes.subarray(0,end).toString().length;
            }
            index += bytes.subarray(pos,end).toString().length;
            pos = end;
            return index;
        };
    };
}
