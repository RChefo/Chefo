// SPDX-License-Identifier: MIT
const fs=require('node:fs');
const path=require('node:path');
const { execFileSync }=require('node:child_process');
module.exports=async ({page,dir,config,root,probe,sleep,edit,report,persist,artifact})=>{
    const record=(k,v)=>{report[k]=v;persist();console.log(k,JSON.stringify(v)?.slice(0,550));};
    const settings=async extra=>{
        const filename=path.join(config,'settings.json');
        fs.writeFileSync(filename,JSON.stringify({...require('jsonc-parser').parse(fs.readFileSync(filename,'utf8')),...extra}));
        await sleep(1000);
    };
    const shots=async k=>{await page.screenshot({path:artifact+'-'+k+'.png'});};
    const put=(name,s)=>fs.writeFileSync(path.join(root,name),s);
    const inspect=async k=>{
        await sleep(1200);
        record(k,await page.evaluate(()=>({quick:document.querySelector('.quick-input-widget')?.innerText.slice(-200),
            frames:[...document.querySelectorAll('iframe')].map(e=>e.title),text:document.body.innerText.slice(-300)})));
        await shots(k);
    };
    execFileSync('git',['init','-b','main',root]);
    put('index.html','<h1>Chefo preview</h1>');
    put('recipe.ts','const value = 2;\n');
    await probe('open',{file:'recipe.ts',id:'typescript'});
    await sleep(3000);
    record('features',await probe('features',{},25000));
    await edit('// mispellledwordd\nconst value:number="wrong";',null,null,2800);
    record('diagnostics',await probe('diagnostics'));
    await shots('diagnostics');
    await probe('save');
    await sleep(600);
    record('history',fs.existsSync(path.join(dir,'history'))?fs.readdirSync(path.join(dir,'history'),{recursive:true}).filter(f=>f.endsWith('.ts')).length:0);
    const command=(id,file)=>probe('command',{id,file},12000).catch(e=>{record(id,e.message);return false;});
    await settings({'chefo.sync.enabled':true,'chefo.sync.folder':path.join(dir,'shared'),'editor.fontSize':17});
    const publishing=command('chefo.sync.publish');
    await inspect('publish');
    await page.getByText('Publish',{exact:true}).last().click({timeout:1800}).catch(()=>page.keyboard.press('Escape'));
    await publishing;
    record('published',fs.existsSync(path.join(dir,'shared/chefo-profile.json')));
    const project=command('projectManager.saveProject');
    await inspect('project');
    await page.keyboard.press('Enter');
    await sleep(750);
    await page.keyboard.press('Escape');
    await project;
    const graph=command('git-graph.view');
    await inspect('graph');
    await graph;
    await probe('open',{file:'index.html',id:'html'});
    const preview=command('livePreview.start.internalPreview.atFile','index.html');
    await sleep(1800);
    await inspect('preview');
    await preview;
    record('urls',page.frames().map(f=>f.url().slice(0,100)));
    await command('livePreview.end');
    persist();
};
