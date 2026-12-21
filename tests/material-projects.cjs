// SPDX-License-Identifier: MIT
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { expect } = require('@playwright/test');
exports.workspace = (profile, root) => {
    const bakery = path.join(profile,'Bakery');
    fs.mkdirSync(bakery);
    fs.writeFileSync(path.join(bakery,'orders.go'),'package main\n');
    const project = path.join(profile,'Counter.code-workspace');
    fs.writeFileSync(project,JSON.stringify({folders:[{path:path.basename(root)},{path:'Bakery'}]}));
    return project;
};
exports.verify = async ({page, open, consistent, icon, tab, tree, entry, glyph, crumb, workspace, profile, output}) => {
    const move = async (from, to) => {
        await page.evaluate(async ([from,to]) => {
            const theme = window.icons.getCurrent();
            const URI = theme.packageRootUri.constructor;
            await theme.fileService.move(new URI(from), new URI(to));
        }, [from,to].map(file=>pathToFileURL(file).href));
    };
    await open('app.ts');
    await consistent('app.ts','typescript');
    await open('orders.go');
    await consistent('orders.go','go');
    await tab('app.ts').click();
    await icon(crumb('app.ts'),'typescript');
    await tab('orders.go').click();
    await icon(crumb('orders.go'),'go');
    await move(path.join(profile,'Bakery/orders.go'),path.join(profile,'Bakery/orders.rs'));
    await consistent('orders.rs','rust');
    await expect(tab('orders.go')).toHaveCount(0);
    await move(path.join(profile,'Bakery/orders.rs'),path.join(workspace,'orders.rs'));
    await consistent('orders.rs','rust');
    await expect(page.locator('.monaco-editor[data-uri*="Kitchen/orders.rs"]:visible').first()).toBeVisible();
    await page.screenshot({path:path.join(output,'material-projects.png')});
    console.log('PASS two workspace roots, editor rename, extension change and move between projects');
};
