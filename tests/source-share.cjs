// SPDX-License-Identifier: MIT
// Nonblank physical lines at exact Git revisions. Git's -I skips binary files.
const {execFileSync}=require('node:child_process');
const refs=process.argv.slice(2);
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:8388608}).trim();
const suffixes=['rs','js','ts','cjs','mjs','jsx','tsx'];
for(const ref of refs.length?refs:['v1.5.0-beta.4','v1.5.0-beta.5','v1.5.0-beta.6','v1.5.0-beta.7','v1.5.0-beta.8']){
    const sha=git('rev-parse','--verify','--end-of-options',ref+'^{commit}');
    const lines=git('grep','-c','-I','-e','[^[:space:]]',sha,'--',...suffixes.map(e=>'*.'+e));
    const counts={};
    for(const line of lines.split('\n')){
        const [,name,n]=line.match(/^\w+:(.*):(\d+)$/);
        const lang=name.endsWith('.rs')?'rust':name.match(/\.tsx?$/)?'ts':'js';
        const paths=['allTracked'];
        if(/^(applications|theia-extensions|rust|tools)\//.test(name)){
            paths.push('product');
            if(!/\/(?:build\.rs|esbuild\.mjs|(?:product|search)-build\.mjs)$/.test(name))paths.push('runtime');
        }
        for(const group of paths){
            const row=counts[group]??={rust:0,ts:0,js:0,total:0};
            row[lang]+=Number(n);
            row.total+=Number(n);
        }
    }
    for(const row of Object.values(counts))row.rustPercent=+(100*row.rust/row.total).toFixed(3);
    console.log(ref,sha.slice(0,10),JSON.stringify(counts));
}
