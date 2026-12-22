// SPDX-License-Identifier: MIT
// Test the shipping resolver independently of the VS Code API.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const [mode,doc,expectation]=process.argv.slice(2);
if(mode){
    const moduleApi=require('node:module');
    const stub=moduleApi.registerHooks({resolve(specifier,ctx,next){
        return specifier==='vscode'?{shortCircuit:true,url:'chefo:empty'}:next(specifier,ctx);
    },load(url,ctx,next){
        return url==='chefo:empty'?{shortCircuit:true,format:'commonjs',source:'module.exports={}'}:next(url,ctx);
    }});
    const {ownsLintConfig}=require('../tools/languages/index.js');
    stub.deregister();
    (async()=>{
        const times=[];
        const cpu=process.cpuUsage();
        for(let i=0;i<31;i++){
            const start=performance.now();
            let file=doc;
            if(mode!=='node'){
                const dir=await require('../artifacts/lint-prototype.node').locate(doc,mode==='direct');
                file=dir&&path.join(dir,'lint.js');
            }
            const result=file?await ownsLintConfig(file):file==='';
            times.push(performance.now()-start);
            assert.equal(result,expectation==='true');
        }
        const spent=process.cpuUsage(cpu);
        console.log(JSON.stringify({first:times.shift(),ms:times.reduce((a,b)=>a+b)/times.length,
            cpu:(spent.user+spent.system)/31000,rss:process.resourceUsage().maxRSS/1024}));
    })();
}else{
    const base=fs.mkdtempSync(path.join(os.tmpdir(),'chefo-lint-'));
    const report={platform:process.platform,arch:process.arch,node:process.version,samples:{}};
    (async()=>{try{
        const root=path.join(base,'project'),folder=path.join(root,'src','main','js','café');
        const doc=path.join(folder,'lint.js'),file=path.join(root,'.ESLintRC.js');
        fs.mkdirSync(folder,{recursive:true});
        fs.writeFileSync(doc,'const price = 3;');
        fs.writeFileSync(file,'{}');
        const modes=['node','native','direct'];
        function measure(name,expected){
            const rows=report.samples[name]={node:[],native:[],direct:[]};
            for(let i=0;i<5;i++){
                for(const mode of modes){
                    const values=execFileSync(process.execPath,[__filename,mode,doc,String(expected)],{encoding:'utf8'});
                    rows[mode].push(JSON.parse(values));
                }
                modes.push(modes.shift());
            }
            for(const mode of modes)console.log(name,mode,...Object.keys(rows[mode][0]).map(key=>rows[mode].map(r=>r[key]).sort((a,b)=>a-b)[2].toFixed(3)));
        }
        measure('small',true);
        for(let i=0;i<4096;i++)fs.writeFileSync(path.join(folder,'sample-'+i+'.js'),'');
        measure('wide',true);
        fs.unlinkSync(file);
        fs.writeFileSync(path.join(root,'package.json'),'{"devDependencies":{"eslint":"9"}}');
        measure('package',true);
        fs.unlinkSync(path.join(root,'package.json'));
        const config=path.join(folder,'eslint.config.mts');
        fs.writeFileSync(config,'{}');
        measure('direct',true);
        // Reuse the same process while configuration changes. A harmless
        // package.json at the project root stops the probe at a known boundary.
        fs.unlinkSync(config);
        fs.writeFileSync(path.join(root,'package.json'),'{}');
        const addon=require('../artifacts/lint-prototype.node');
        for(const [name,match] of [['.eslintrc.',false],['.eslintignore.txt',false],
            ['eslint.config.js.bak',false],['.eslintignore',true],['.EsLintRc.YAML',true],
            ['ESLint.Config.cts',true],['eslint.config.ts',true],['.eslintrc',true]]){
            const marker=path.join(folder,name);
            if(process.platform==='win32'&&name.endsWith('.'))continue;
            fs.writeFileSync(marker,'');
            assert.equal(await addon.locate(doc,true),match?'':root);
            fs.unlinkSync(marker);
            assert.equal(await addon.locate(doc,true),root);
        }
        fs.mkdirSync('artifacts',{recursive:true});
        fs.writeFileSync('artifacts/lint-'+process.platform+'-'+process.arch+'.json',JSON.stringify(report,null,2));
    }finally{fs.rmSync(base,{recursive:true,force:true,maxRetries:5});}})();
}
