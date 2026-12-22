// SPDX-License-Identifier: MIT
// Renderer regression only. Exercise the packaged notification service with
// synthetic notes. Actual downloads are covered by update-desktop.cjs.
module.exports=async page=>{
    const {expect}=require('@playwright/test');
    await page.evaluate(()=>{
        const container=window.theia.container;
        const key=[...container._bindingDictionary._map.keys()].find(id=>id?.prototype?.canRestart&&id.prototype.notifyProgress);
        const notes='Test the entire notification with a large changelog. '.repeat(11)+'End of release notes.';
        container.get(key).updateAvailable(true,{version:'notification test',notes});
    });
    const offer=page.locator('.theia-notification-list-item:visible').filter({hasText:'Chefo notification test is available'}).first();
    await expect(offer.getByText('Update Now',{exact:true})).toBeVisible({timeout:15000});
    await expect(offer).toContainText('End of release notes.');
    await expect(offer.locator('.theia-notification-actions .collapse')).toBeVisible();
    await page.screenshot({path:'artifacts/long-offer.png'});
    await offer.getByText('Later',{exact:true}).click();
    await expect(offer).toBeHidden();
    console.log('PASS long notification exposes both actions without an additional click');
};
