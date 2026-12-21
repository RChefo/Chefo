/**
 * This file can be edited to adjust the ESBuild build process.
 * To reset, delete this file and rerun theia build again.
 */
import { browserOptions, watch } from './gen-esbuild.browser.mjs';
import { nodeOptions } from './gen-esbuild.node.mjs';
import { electronOptions } from './gen-esbuild.electron.mjs';
import esbuild from 'esbuild';

import { productCopy, notices } from './product-build.mjs';
import { quickOpen } from './search-build.mjs';

nodeOptions.plugins.unshift(quickOpen);

for (const options of [browserOptions, nodeOptions, electronOptions]) {
    options.plugins.unshift(productCopy);
    options.metafile = !watch;
}

const browserContext = await esbuild.context(browserOptions);
const nodeContext = await esbuild.context(nodeOptions);
const electronContext = await esbuild.context(electronOptions);

if (watch) {
    await Promise.all([
        browserContext.watch(),
        nodeContext.watch(),
        electronContext.watch(),
    ]);
} else {
    try {
        const frontend = await browserContext.rebuild();
        await browserContext.dispose();
        const backend = await nodeContext.rebuild();
        await nodeContext.dispose();
        const electron = await electronContext.rebuild();
        await electronContext.dispose();
        notices([frontend, backend, electron]);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}
