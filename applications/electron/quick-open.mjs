// SPDX-License-Identifier: MIT
import { Transform } from 'node:stream';
import { nativeServices } from './directory.mjs';

// The caller supplies the same locale-lowercased tokens as FileSearchServiceImpl.
// A miss on any one token is sufficient. Leave short or unusual queries alone.
export function selectToken(patterns) {
    if ('I'.toLocaleLowerCase() !== 'i') { return; }
    let best = '';
    for (const word of patterns) {
        if (word.length > best.length && /^[\x20-\x7e]{3,128}$/.test(word)) { best = word; }
    }
    return best || undefined;
}

export function createFilter(encoded) {
    let engine;
    let failed = false;
    const fail = () => {
        if (!failed) { console.warn('Quick Open acceleration unavailable. Using Theia search.'); }
        failed = true;
    };
    return (input, patterns) => {
        if (failed || process.env.CHEFO_DISABLE_RUST_SEARCH === '1') { return input; }
        const token = selectToken(patterns);
        if (!token) { return input; }
        const native = process.env.CHEFO_DISABLE_NATIVE_SEARCH!=='1' && nativeServices();
        if (native) {
            const words = patterns.filter(w=>/^[\x20-\x7e]{1,128}$/.test(w)).slice(0,8);
            let continued = false;
            return input.pipe(new Transform({
                transform(chunk, _, done) {
                    const previous = continued;
                    if (chunk.length) { continued = chunk[chunk.length-1] !== 10; }
                    let kept;
                    try { kept = native.candidates(chunk,words,previous); }
                    catch { /* Theia will apply the complete original matcher. */ }
                    done(null,kept ?? chunk);
                }
            }));
        }
        try {
            if (!engine) {
                const module = new WebAssembly.Module(Buffer.from(encoded, 'base64'));
                const { memory, buffer, filter } = new WebAssembly.Instance(module).exports;
                const offset = buffer();
                engine = { filter, query: Buffer.from(memory.buffer, offset, 128),
                    block: Buffer.from(memory.buffer, offset + 128, 65536) };
            }
        } catch {
            fail();
            return input;
        }

        // No await or stream callbacks while the module owns the scratch space.
        // Copy results before returning to Node so concurrent roots never alias it.
        let continued = false;
        return input.pipe(new Transform({
            transform(chunk, _, done) {
                const previous = continued;
                if (chunk.length) { continued = chunk[chunk.length - 1] !== 10; }
                if (failed || chunk.length > engine.block.length) { return done(null, chunk); }
                let output;
                try {
                    engine.query.write(token, 'ascii');
                    engine.block.set(chunk);
                    const kept = engine.filter(chunk.length, token.length, previous);
                    if (kept < 0 || kept > chunk.length) { throw Error('Invalid filter length'); }
                    output = kept === chunk.length ? chunk : Buffer.from(engine.block.subarray(0, kept));
                } catch {
                    fail();
                    output = chunk;
                }
                done(null, output);
            }
        }));
    };
}
