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
    execFileSync('git',['-C',root,'fetch','--depth=1',require('node:url').pathToFileURL(process.cwd()).href,'HEAD'],{stdio:'pipe'});
    execFileSync('git',['-C',root,'update-ref','refs/heads/main','FETCH_HEAD']);
    // Keep the real history, without marking every absent source file as deleted in the test workspace.
    execFileSync('git',['-C',root,'sparse-checkout','set','--no-cone','/sample-only']);
    execFileSync('git',['-C',root,'read-tree','-mu','HEAD']);
    put('index.html','<h1>Chefo preview</h1>');
    put('recipe.ts','const value = 2;\n');
    await probe('open',{file:'recipe.ts',id:'typescript'},30000);
    await sleep(3000);
    record('features',await probe('features',{},40000));
    await edit('// mispellledwordd\nconst value:number="wrong";',null,null,2800);
    record('diagnostics',await probe('diagnostics'));
    await shots('diagnostics');
    await probe('save');
    await sleep(600);
    record('history',fs.existsSync(path.join(dir,'history'))?fs.readdirSync(path.join(dir,'history'),{recursive:true}).filter(f=>f.endsWith('.ts')).length:0);
    const command=(id,file)=>probe('command',{id,file},24000).catch(e=>{record(id,e.message);return false;});
    await settings({'chefo.sync.enabled':true,'chefo.sync.folder':path.join(dir,'shared'),'editor.fontSize':17});
    const publishing=command('chefo.sync.publish');
    await inspect('publish');
    await page.getByText('Publish',{exact:true}).last().click({timeout:1800}).catch(()=>page.keyboard.press('Escape'));
    await publishing;
    record('published',fs.existsSync(path.join(dir,'shared/chefo-profile.json')));
    const shared=path.join(dir,'shared/chefo-profile.json');
    if(report.published){
        record('exported',JSON.parse(fs.readFileSync(shared)).settings['editor.fontSize']===17);
        if(report.features.profileMatches && report.exported){
            await settings({'editor.fontSize':14});
            const applying=command('chefo.sync.apply');
            await inspect('review');
            if ((await page.locator('.quick-input-widget').innerText()).includes('0 Selected')) { await page.locator('.quick-input-widget .monaco-checkbox').first().click({timeout:2000}); }
            await page.locator('.quick-input-widget').getByText('OK',{exact:true}).click({timeout:2000});
            await inspect('choice');
            await page.getByText('Use selected values',{exact:true}).last().click({timeout:1800}).catch(()=>page.keyboard.press('Escape'));
            await applying;
            record('restored',require('jsonc-parser').parse(fs.readFileSync(path.join(config,'settings.json'),'utf8'))['editor.fontSize']===17);
        }
    }
    const project=command('projectManager.saveProject');
    await inspect('project');
    await page.keyboard.press('Enter');
    await sleep(750);
    await page.keyboard.press('Escape');
    await project;
    const projectFiles=fs.readdirSync(config,{recursive:true}).filter(x=>path.basename(x)==='projects.json');
    record('savedProject',projectFiles.some(f=>fs.readFileSync(path.join(config,f),'utf8').includes('Sample')));
    const graph=command('git-graph.view');
    await inspect('graph');
    await graph;
    // The command resolves before Git Graph finishes loading the repository.
    const subject=execFileSync('git',['-C',root,'log','-1','--format=%s'],{encoding:'utf8'}).trim();
    const started=Date.now();
    let frames=[];
    do {
        frames=await Promise.all(page.frames().slice(1).map(f=>f.locator('body')
            .innerText({timeout:1200}).catch(()=>'')));
        if(frames.some(s=>s.includes('main')&&s.includes(subject)))break;
        await sleep(300);
    } while(Date.now()-started<30000);
    record('graphText',frames);
    record('graphLoadMs',Date.now()-started);
    require('node:assert/strict').ok(frames.some(s=>s.includes('main')&&s.includes(subject)), 'Git Graph branch and actual HEAD');
    await shots('graph');
    await probe('open',{file:'index.html',id:'html'},30000);
    let connected=false;
    page.on('websocket',ws=>{
        if (/^ws:\/\/(localhost|127\.0\.0\.1):/.test(ws.url())) { connected=true; }
    });
    const preview=command('livePreview.start.internalPreview.atFile','index.html');
    await sleep(1800);
    await inspect('preview');
    await preview;
    record('urls',page.frames().map(f=>f.url().slice(0,100)));
    const content=async term=>{
        for(let i=0;i<80;i++){
            const frame=page.frames().find(f=>/^http:\/\/(localhost|127\.0\.0\.1):\d+\/(?:[^?#]+\/)?index\.html(?:[?#]|$)/.test(f.url()));
            if(frame && (await frame.locator('h1').textContent({timeout:250}).catch(()=>''))===term) return true;
            await sleep(250);
        }
        return false;
    };
    record('rendered',await content('Chefo preview'));
    // Loading the static HTML can precede activation of the reload script.
    for(let i=0;i<30&&!connected;i++)await sleep(100);
    record('socketSeen',connected);
    const modified=Date.now();
    put('index.html','<h1>Updated page</h1>');
    record('refreshed',await content('Updated page'));
    record('refreshMs',Date.now()-modified);
    record('rootWarning',report.preview.text.includes('not a child of the server root'));
    await command('livePreview.end');
    const assert=require('node:assert/strict');
    for (const [key,value] of Object.entries(report.features)) {
        if(key!=='user') assert.equal(value,key!=='trackingLoaded',key);
    }
    for (const key of ['published','exported','restored','savedProject','rendered','refreshed']) assert.equal(report[key],true,key);
    assert.equal(report.rootWarning,false);
    assert.ok(report.history>0);
    assert.ok(report.graphText.some(text=>text.includes('main')));
    assert.ok(report.diagnostics.some(([s])=>s==='cSpell') && report.diagnostics.some(([s])=>s==='ts'));
    persist();
};
