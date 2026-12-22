// SPDX-License-Identifier: MIT
import { createRequire } from 'node:module';
import path from 'node:path';

let services;
export function nativeServices() {
    const dir = process.env.CHEFO_NATIVE_DIR;
    if (!dir || !path.isAbsolute(dir) || services === false) { return; }
    try {
        const file = path.join(dir, 'chefo_services.node');
        return services ??= createRequire(file)(file);
    } catch {
        services = false;
    }
}

// Do not cache directory contents. Only accelerate the local disk provider.
// Delegate links, including dangling links, to the original stat implementation.
export async function listDirectory(provider, resource, addon) {
    const folder = provider.toFilePath(resource);
    if (!folder.isWellFormed()) { return; }
    const batch = await addon.directory(folder);
    const rows = [];
    const special = [];
    let start = 0;
    while (start < batch.length) {
        const end = batch.indexOf('\0', start);
        if (end < 0) { return; }
        const kind = batch[start];
        const name = batch.slice(start + 1, end);
        if (!name || !'012s'.includes(kind)) { return; }
        if (kind === 's') { special.push(name); }
        else { rows.push([name, Number(kind)]); }
        start = end + 1;
    }
    // Bound fanout even for a folder containing thousands of links.
    let index = 0;
    await Promise.all(Array.from({length: Math.min(8, special.length)}, async () => {
        while (index < special.length) {
            const name = special[index++];
            try { rows.push([name, (await provider.stat(resource.resolve(name))).type]); }
            catch (error) { provider.logger.error(error); }
        }
    }));
    return rows;
}

export async function readDisk(provider, resource) {
    if (process.env.CHEFO_DISABLE_RUST_DIRECTORY === '1') { return; }
    const addon = nativeServices();
    if (!addon) { return; }
    try { return await listDirectory(provider, resource, addon); }
    catch { /* Preserve Theia error conversion, permissions and invalid paths. */ }
}
