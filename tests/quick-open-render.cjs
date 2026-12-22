// SPDX-License-Identifier: MIT
const assert=require('node:assert/strict');
module.exports=async function measurePicker(page,names,stress) {
    await page.keyboard.press(process.platform==='darwin'?'Meta+p':'Control+p');
    const input = page.locator('.quick-input-widget:visible input').first();
    await input.waitFor({timeout:15000});
    if (stress) {
        await page.evaluate(()=>{
            const container = window.theia.container;
            const key = [...container._bindingDictionary._map.keys()].find(id=>
                id?.prototype?.getPicks && id.prototype.compareItems && id.prototype.toItem);
            const picker = container.get(key);
            const original = picker.fileSearchService;
            window.chefoTrace = [];
            // Theia builds functions dynamically on each property read from its RPC proxy.
            picker.fileSearchService = {
                async find(...args) {
                    const start = performance.now();
                    const matches = await original.find(...args);
                    window.chefoTrace.push({ term:args[0], rpcMs:+(performance.now()-start).toFixed(2), count:matches.length });
                    return matches;
                }
            };
        });
    }
    const row = [];
    for (const name of Array(stress ? 5 : 1).fill(names).flat()) {
        // Start on actual input and measure the first matching rendered list entry.
        await input.evaluate((field,name)=>{
            const picker = field.closest('.quick-input-widget');
            window.chefoQueryTime = new Promise(resolve=>{
                field.addEventListener('input',()=>{
                    const start = performance.now();
                    const timer = setTimeout(()=>{observer.disconnect();resolve(null);},10000);
                    const observer = new MutationObserver(()=>{
                        if ([...picker.querySelectorAll('.monaco-list-row')].some(el =>
                            el.getClientRects().length && el.textContent.includes(name+'.txt'))) {
                            observer.disconnect();
                            clearTimeout(timer);
                            resolve(performance.now()-start);
                        }
                    });
                    observer.observe(picker,{childList:true,subtree:true,characterData:true});
                },{once:true,capture:true});
            });
        },name);
        await input.fill(name.toLowerCase());
        const duration = await page.evaluate(()=>window.chefoQueryTime);
        assert.ok(Number.isFinite(duration), 'Missing search result for '+name);
        row.push(+duration.toFixed(2));
    }
    return row;
};
