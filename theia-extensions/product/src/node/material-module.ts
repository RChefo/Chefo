// SPDX-License-Identifier: MIT
import { ContainerModule } from '@theia/core/shared/inversify';
import { PluginDeployerParticipant } from '@theia/plugin-ext/lib/common/plugin-protocol';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

// The extension customizes its own manifest and SVGs. Use one versioned copy per
// user profile and publish it atomically, never changing the original installation.
async function prepare(source: string, target: string): Promise<string> {
    const manifest = path.join(target, 'PKief.material-icon-theme/extension/dist/material-icons.json');
    const installed = () => fs.access(manifest).then(() => true, () => false);
    if (await installed()) { return target; }
    try {
        const parent = path.dirname(target);
        await fs.mkdir(parent, { recursive: true });
        const staging = await fs.mkdtemp(path.join(parent, 'preparing-'));
        // The release contains over a thousand tiny files. Keep the I/O queue
        // bounded and avoid repeated metadata lookups for each SVG on Windows.
        const pending: [string, string][] = [];
        for (const entry of await fs.readdir(source, { recursive: true, withFileTypes: true })) {
            const original = path.join(entry.parentPath, entry.name);
            const copy = path.join(staging, path.relative(source, original));
            if (entry.isDirectory()) { await fs.mkdir(copy, { recursive: true }); }
            else if (entry.isFile()) { pending.push([original, copy]); }
        }
        await Promise.all(Array.from({ length: 6 }, async () => {
            for (let pair = pending.pop(); pair; pair = pending.pop()) {
                await fs.copyFile(pair[0], pair[1]);
            }
        }));
        await fs.rename(staging, target);
        return target;
    } catch (error) {
        if (await installed()) { return target; }
        console.warn('Could not initialize the writable Material Icon Theme copy.', error);
        return source;
    }
}

export default new ContainerModule(bind => {
    const { CHEFO_MATERIAL_SOURCE: source, CHEFO_MATERIAL_PROFILE: target } = process.env;
    if (!source || !target) { return; }
    // Start alongside other backend contributions. Only extension discovery waits.
    const directory = prepare(source, target);
    bind<PluginDeployerParticipant>(PluginDeployerParticipant).toConstantValue({
        async onWillStart(context) {
            context.systemEntries.push('local-dir:' + await directory);
        }
    });
});
