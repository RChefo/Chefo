// SPDX-License-Identifier: MIT
// Exercise a native window close on macOS and verify actual application exit.
// Only for Playwright-owned, single-window synthetic editor instances.
module.exports=async function close(app,page){
    const child=app.process();
    if(process.platform!=='darwin'||!page||page.isClosed())return app.close();
    let timer;
    try{
        const exited=new Promise(resolve=>child.once('exit',resolve));
        const win=await app.browserWindow(page);
        await win.evaluate(w=>w.close());
        const code=await Promise.race([exited,new Promise((_,reject)=>{
            timer=setTimeout(()=>{
                child.kill();
                reject(Error('Native window closed without application exit'));
            },60000);
        })]);
        if(code!==0)throw Error('Unexpected editor exit '+code);
    }finally{clearTimeout(timer);}
};
