// SPDX-License-Identifier: MIT
// Only for Playwright-owned, single-window synthetic editor instances.
// A helper can inherit the transport even after Electron exits normally.
// Require the real application exit and reject any crash or forced shutdown.
module.exports=async function close(app,page){
    const child=app.process();
    if(child.exitCode!==null||child.signalCode!==null)throw Error('Editor exited before the close request');
    let timer;
    try{
        const result=new Promise((resolve,reject)=>{
            child.once('exit',(code,signal)=>{
                if(code===0&&!signal)resolve();
                else reject(Error('Unexpected editor exit '+(signal||code)));
            });
            timer=setTimeout(()=>{
                reject(Error('No process exit within 60 seconds of closing the editor'));
                child.kill();
            },60000);
        });
        const request=async()=>{
            if(process.platform==='darwin'&&page&&!page.isClosed()){
                const win=await app.browserWindow(page);
                await win.evaluate(w=>w.close());
            }else await app.close();
            return result;
        };
        await Promise.race([result,request()]);
        console.log('Isolated application exited normally');
    }finally{clearTimeout(timer);}
};
