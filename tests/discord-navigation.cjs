// SPDX-License-Identifier: MIT
// Called from the isolated multi-root Windows workflow with the --cursor flag.
const { expect } = require('@playwright/test');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
module.exports = async ({ page, card, app, live, select, check, count }) => {
    const checks = () => app.evaluate(() => globalThis.chefoChecks);
    const tab = file => page.locator('.lm-TabBar-tab:visible').filter({ hasText: file }).first();
    const line = n => 'Editing index.ts - Line ' + n;
    const at = async n => check(line(n), 'In Chefo', 'lang_typescript');
    const assertReply = async before => {
        if (!live) { return; }
        await expect.poll(count, { timeout: 8000 }).toBeGreaterThan(before);
        expect(count()).toBe(before + 1);
        expect((await checks()).at(-1).match).toBe(true);
    };
    const timer = async () => (await card.locator('.chef-rpc-time').innerText()).split(' ')[0]
        .split(':').reduce((total, part) => 60 * total + Number(part), 0);
    const start = Date.now();
    const elapsed = await timer();
    await select('index.ts');
    await at(1);
    if (live) { expect((await checks()).at(-1).match).toBe(true); }
    let before = count();
    await page.keyboard.press('Control+Home');
    for (let i = 0; i < 41; i++) { await page.keyboard.press('ArrowDown'); }
    await at(42);
    await assertReply(before);
    console.log('PASS 41 arrow movements reached line 42');
    before = count();
    for (let i = 0; i < 8; i++) { await page.keyboard.press('ArrowRight'); }
    await delay(500);
    expect(count()).toBe(before);
    const view = page.locator('.monaco-editor[data-uri*="index.ts"]:visible').first();
    await view.locator('.view-line').filter({ hasText: 'row39 ' }).first().click({ position: { x: 12, y: 6 } });
    await at(39);
    await assertReply(before);
    console.log('PASS mouse moved to line 39 and column-only changes produced no update');
    await select('sample.py');
    await check('Editing sample.py - Line 1', 'In Example', 'lang_python');
    before = count();
    for (let i = 0; i < 6; i++) {
        await tab('index.ts').click();
        await tab('sample.py').click();
    }
    await tab('index.ts').click();
    await at(39);
    await assertReply(before);
    console.log('PASS 13 rapid tab switches restored the final cursor, file, project and language');
    before = count();
    await page.keyboard.press('Control+End');
    await at(90);
    await assertReply(before);
    const drift = Math.abs(await timer() - elapsed - (Date.now() - start) / 1000);
    expect(drift).toBeLessThan(2);
    console.log('PASS elapsed time stayed anchored across navigation');
    if (live) {
        const observed = await checks();
        expect(observed.length).toBeGreaterThanOrEqual(7);
        expect(observed.every(x => x.match)).toBe(true);
        const intervals = observed.slice(1).map((x, i) => x.at - observed[i].at);
        console.log('Client matched text, state, timer, tooltip and images. Acknowledgement intervals in ms', intervals.join(', '));
        expect(Math.min(...intervals)).toBeGreaterThan(3800);
        // Closing from a new cursor position must cancel the queued update.
        await page.keyboard.press('Control+Home');
        await at(1);
        expect(count()).toBe(observed.length);
    }
};
