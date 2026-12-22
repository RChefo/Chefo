// SPDX-License-Identifier: MIT
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const base = 'artifacts/';
const output = process.env.CHEFO_REPORT || 'installed';
const groups = [0,1,2,3];
async function launch(index) {
    return new Promise((resolve,reject) => {
        const args = index === 'settings' ? ['--project'] : index === 'providers' ? ['--providers'] : ['--shard',String(index)];
        const child = spawn(process.execPath,['tests/languages-desktop.cjs',...args], {
            env: { ...process.env, CHEFO_REPORT: output + index, CHEFO_CLEAN_PATH:'1' },
            stdio:['ignore','inherit','inherit'],windowsHide:true
        });
        child.on('error',reject);
        child.on('exit',code => resolve(code));
    });
}
function combine() {
    const parse = x => JSON.parse(fs.readFileSync(path.join(base,output + x + '.json')));
    const parts = groups.map(parse);
    const catalog = parts[0].catalog;
    const report = {
        version:parts[0].version, modes:catalog.length, cleanPath:parts.every(p=>p.cleanPath),
        checks:{...parse('settings').checks,...parse('providers').checks},
        errors:[...parts,parse('settings'),parse('providers')].flatMap(p=>p.errors).map(e=>e.replace(/[A-Za-z]:[\\/].*?[\\/]Sample[\\/]/gi,'Sample/')),
        newGoTools:parts.flatMap(p=>p.newGoTools || []),
        active:Array.from(new Set(parts.flatMap(p=>p.active || []))).filter(k=>k !== 'test.language-probe').sort(),
        rows:parts.flatMap(p=>p.rows).sort((a,b)=>a.id.localeCompare(b.id))
    };
    fs.writeFileSync(base+output+'.json',JSON.stringify(report,null,2));
    assert.deepEqual(report.rows.map(row=>row.id).sort(),catalog);
    assert.deepEqual(report.newGoTools,[]);
    assert.equal(report.cleanPath,true);
    assert.equal(Object.keys(report.checks).length,18);
    assert.ok(report.rows.find(r => r.id === 'javascript')?.fixed?.includes('let price'), 'ESLint quick fix was applied');
    for (const [k,check] of Object.entries(report.checks)) { assert.ok(check.pass,k); }
    for (const row of report.rows) {
        assert.equal(row.error,undefined,row.id);
        assert.equal(row.actual,row.id);
        assert.deepEqual(row.prefs.slice(0,3), [true,true,true],row.id);
    }
    console.log('Checked',catalog.length,'modes in the installed editor');
}
async function main() {
    if (!process.argv.includes('--combine')) {
        for (const batch of [[0,1],[2,3],['settings','providers']]) {
            const results = await Promise.all(batch.map(launch));
            console.log('Profile exits',batch,results);
            if(results.some(code=>code!==0))process.exitCode=1;
        }
    }
    combine();
}
main().catch(e=>{console.error(e);process.exitCode=1;});
