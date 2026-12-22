// SPDX-License-Identifier: MIT
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {expandUpdateOffers}=require('../applications/electron/product-build.mjs');
test('long update offers open fully while regular messages retain their original behavior',()=>{
    const original=fs.readFileSync(require.resolve('@theia/messages/lib/browser/notifications-manager'),'utf8');
    const source=expandUpdateOffers(original);
    const body=source.slice(source.indexOf('    showMessage(plainMessage) {'),source.indexOf('this.notifications.set(messageId, notification);',source.indexOf('    showMessage(plainMessage) {')));
    const show=Function('plainMessage','messageId',body.slice(body.indexOf('const message = this.contentRenderer'))+'return {collapsed,expandable,actions};');
    const context={contentRenderer:{renderMessage:s=>s},toNotificationType:()=>1,isExpandable:s=>s.length>500};
    const actions=['Update Now','Later'];
    const text='Chefo 1.5.0-beta.7 is available.\n'+'a'.repeat(900);
    assert.deepEqual(show.call(context,{text,actions}),{collapsed:false,expandable:true,actions});
    assert.equal(show.call(context,{text,actions:['Other']}).collapsed,true);
    assert.equal(show.call(context,{text:'Other'.repeat(110),actions}).collapsed,true);
    assert.throws(()=>expandUpdateOffers(''),/Review/);
    require('esbuild').transformSync(source);
});
