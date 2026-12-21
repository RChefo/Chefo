// SPDX-License-Identifier: MIT
// Compare installed test artifacts without publishing the runners' paths or raw process logs.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
const languages=['javascript','typescript','python','go','rust','c','html','json','css','lua'];
const results={};
const lines=[
    '### Installed language samples on macOS',
    '',
    'A check means the test observed a result on that sample. A dash means it did not. Completion checks a matching label, which can also be a snippet or a word suggestion. Syntax and lint use separate samples. Spelling results are excluded. Format records a provider edit. Save, paste and type record changes beyond the supplied text. These checks cannot establish comprehensive support.',
    '',
    '| Mode | CPU | Completion | Syntax | Lint | Format | Save | Paste | Type |',
    '|---|---|---|---|---|---|---|---|---|'
];
const diagnostics=entries=>entries.some(([source,msg])=>source!=='cSpell' && !/^(No grammar constraints|Problems loading reference|Failed to load schema)/.test(msg));
for(const [arch,folder] of [['arm64',process.argv[2]],['x64',process.argv[3]]]){
    const input=JSON.parse(fs.readFileSync(path.join(folder,'mac-languages.json')));
    assert.equal(input.version,require('../package.json').version);
    assert.equal(input.rows.length,languages.length);
    assert.deepEqual(input.rows.map(r=>r.actual),languages);
    assert.ok(input.rows.every(r=>!r.error));
    results[arch]={events:input.errors.length,rows:input.rows};
}
for (const [i,id] of languages.entries()){
    for (const [arch,data] of Object.entries(results)){
        const r=data.rows[i];
        const values=[r.suggestion,diagnostics(r.syntax),diagnostics(r.semantic),r.formatEdits>0,r.saved,r.pasted,r.typed];
        lines.push('| '+[id,arch,...values.map(x=>x?'✓':'–')].join(' | ')+' |');
    }
}
lines.push('', 'Renderer event counts were '+results.arm64.events+' on Apple Silicon and '+results.x64.events+' on Intel. The per-mode results show what the probes observed even when a request was canceled.');
fs.writeFileSync('artifacts/mac-language-table.md',lines.join('\n')+'\n');
