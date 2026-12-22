// SPDX-License-Identifier: MIT
// Render only observed outcomes. Keep synthetic samples separate from claims of general support.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const data = JSON.parse(fs.readFileSync('artifacts/' + (process.env.CHEFO_REPORT || 'installed') + '.json'));
const cases = require('./language-cases.cjs');
const rows = data.rows;
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const md = s => String(s).replace(/\|/g,'\\|').replace(/\n/g,' ');
const signal = diagnostics => diagnostics?.some(([source,m]) => source!=='cSpell' &&
    !/^(No grammar constraints|Problems loading reference|Cannot find libdevice|Cannot find CUDA installation|Failed to load schema)/.test(m));
const features = [
    ['Detect', r=>r.detected === r.id],
    ['Suggest', r=>r.specialized && !!r.suggestion],
    ['()', r=>r.pair], ['{}',r=>r.brace], ['Double',r=>r.quote], ['Single',r=>r.singleQuote],
    ['Indent',r=>r.indent],
    ['Syntax',r=>r.specialized && signal(r.syntax)],
    ['Lint',r=>r.specialized && signal(r.semantic)],
    ['Fix',r=>r.fixes?.names?.length > 0 && !r.semantic?.some(([source])=>source==='cSpell')],
    ['Format',r=>r.formatEdits > 0],
    ['Save',r=>r.saved],['Paste',r=>r.pasted],['Type',r=>r.typed]
];
const notes = {};
const note = (ids,message) => ids.split(' ').forEach(k=>notes[k]=message);
note('javascript javascriptreact','JS project type checking enabled in fixture. ESLint fallback supplies fixes.');
note('typescript typescriptreact','Project libraries and tsconfig affect results.');
note('go go.mod go.sum go.work go.asm gotmpl','Bundled Go and gopls. Module downloads may be required.');
note('c cpp objective-c objective-cpp cuda-cpp','Bundled clangd. Supply matching SDK, headers and compile flags.');
note('javascriptreact','JSX mode. JSX runtime packages belong to the project.');
note('python','BasedPyright and Ruff. Interpreter and packages needed for execution and imports.');
note('rust ra_syntax_tree','Bundled rustfmt. Project analysis requires Cargo, rustc and the standard library.');
note('shellscript','Bash LS and shfmt. ShellCheck is separate.');
note('java','Bundled language-service JRE. Project builds may require a JDK.');
note('php','Prettier and PHP parser. Execution and upstream PHP validation require PHP.');
note('sql','Dialect-specific formatting only. No database connection.');
note('vue','Prettier only. No Vue language server.');
note('graphql','Syntax and formatting only. No project schema validation.');
note('dockerfile','Dockerfile language server. Container execution requires a separate engine.');
note('json jsonc snippets jsonl yaml dockercompose xml svg dtd xsl rnc toml','Schema-based features depend on the file and available schemas.');
note('svelte','Framework versions and project package types can change results.');
note('css scss less html handlebars','Bundled web tooling. Template-specific semantics vary.');
note('jade','Pug formatting via Prettier. No template type checking.');
note('markdown','Built-in Markdown support, markdownlint and Prettier.');
note('lua','Lua language server. Execution needs a Lua runtime.');
function noteFor(r) {
    if (r.error) { return 'Probe failed. ' + r.error.slice(0,60); }
    const n = notes[r.id] || (!r.specialized ? 'Generic probe only. No language-specific conclusion.' :
        'Editor or grammar support only unless shown. No dedicated server verified.');
    return (r.detected !== r.id ? 'Selected manually from ' + r.detected + '. ' : '') + n;
}
const totals = features.map(([label,test])=>[label,rows.filter(test).length]);
assert.equal(rows.length,data.modes);
const platform=process.argv[2];
const label=platform&&({'win32-x64':'Windows x64','darwin-x64':'macOS Intel','darwin-arm64':'macOS Apple Silicon'})[platform];
if(platform){
    assert.ok(label);
    assert.equal(data.cleanPath,true);
    assert.equal(Object.keys(data.checks).length,18);
    assert.ok(rows.every(row=>!row.error&&row.actual===row.id));
}
const ver = 'Chefo ' + data.version + ' · ' + (label||'Windows x64');
const list = rows.map(r=>[r.id,...features.map(([,test])=>test(r)?'✓':'–'),noteFor(r)]);
const preamble = [
    'This report covers ' + rows.length + ' modes in the installed application. Tests used synthetic projects, fresh profiles and a restricted PATH with system tools and the packaged services. Network access remained available on the test machine.',
    'A check mark means the result was observed for the tested example. A dash means the example did not demonstrate it. No row certifies complete language support. Some IDs are embedded modes, output views or data formats.',
    'Detect records automatic selection of the sample file. Otherwise the test selected the mode explicitly. Suggest requires an expected label in the live Monaco list. A snippet or word can match the same label. The pair columns test parentheses, braces, double quotes and single quotes on a blank line. Indent checks the new line after the supplied context.',
    'Syntax and Lint count diagnostics on separate malformed and semantic or lint samples. Spelling diagnostics, common missing-schema errors and CUDA setup warnings are excluded. Fix excludes samples with a spelling diagnostic because the provider might only be offering dictionary suggestions. They do not establish the diagnostic category or prove every error is caught. Fix means a quick action was offered. A correction was applied only where the evidence records the changed buffer.',
    'Format counts a non-empty provider edit. Save checks a change on disk beyond trailing line breaks. Paste and Type measure actual edits after Monaco paste and final-character input. Provider triggers vary by language. The tests do not simulate every physical keyboard layout or use the system clipboard.',
    'JavaScript fixtures used a tsconfig with checkJs. The language sweep records diagnostics, actions, edits and input samples in installed.json. See the language service guide for runtime requirements.'
];
const checks = Object.entries(data.checks);
const description = 'The two configuration profiles passed ' + checks.filter(([,v])=>v.pass).length + ' of ' + checks.length +
    ' checks. The six profiles emitted ' + data.errors.length + ' renderer error events. Review the evidence before interpreting a missing result.';
const incidentNotes = 'The fixtures deliberately edit invalid files, including go.mod. Rapid edits can also cancel outstanding requests. The JSON evidence retains renderer events, including opaque messages without enough detail to attribute them. A completed probe does not certify error-free operation.';
const header = ['Mode',...features.map(f=>f[0]),'Limits'];
const text = ['# '+ver+' language compatibility','',preamble.join('\n\n'),'',description,'',incidentNotes,'',
    '## Installed results','',header.join(' | '),header.map(()=> '---').join(' | '),
    ...list.map(row=>row.map(md).join(' | ')), '',
    '## Configuration checks','',...checks.map(([key,outcome])=>'- '+key+' '+(outcome.pass?'passed':'failed')),
    '', '[Language service guide](language-tools.md) · [Test harness](../tests/languages-desktop.cjs)', ''].join('\n');
fs.writeFileSync(platform?'docs/languages-'+platform+'.md':'docs/language-compatibility.md',text);
console.log('Outcomes', JSON.stringify(totals));
const evidence = r => ({
    file:r.file, detected:r.detected, active:r.actual, source:r.source,
    probes:cases[r.id]||'Generic editor input only',
    matched:r.suggestion, suggestions:r.candidates,
    malformed:r.syntax, secondSample:r.semantic,
    actions:r.fixes?.names, applied:r.fixed, formatEdits:r.formatEdits, typed:r.typedText,
    pasted:r.pasteText, disk:r.disk, notes:[r.error,r.actionsError,r.formatError,r.fixError].filter(Boolean)
});
const mascot = fs.readFileSync('theia-extensions/product/src/browser/icons/ember.svg').toString('base64');
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${ver} · Language compatibility</title>
<style>
:root{color-scheme:dark;--paper:#17181b;--edge:#38383e;--muted:#bcbac1;--hot:#ffac78;--cool:#9cddc1}
*{box-sizing:border-box}body{margin:0 auto;max-width:1480px;padding:34px clamp(16px,4vw,56px) 80px;font:15px/1.5 'Segoe UI',sans-serif;background:#121315;color:#faf4ed}header{display:flex;align-items:center;gap:15px;margin-bottom:24px}h1,h2,p{margin:0}h1{font-size:clamp(28px,4vw,46px);letter-spacing:-.045em;line-height:1.15;margin-bottom:8px}h2{font-size:20px}small,label{font-size:13px;color:var(--muted)}.brand{font-weight:600;letter-spacing:.1em;text-transform:uppercase;font-size:12px;color:var(--hot)}p{color:var(--muted);max-width:94ch;margin-bottom:12px}.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:22px 0}.stat{padding:16px;background:#202125;border:1px solid var(--edge);border-radius:12px}.stat b{display:block;font-size:25px;color:#fff;font-weight:600;letter-spacing:-.035em}.stat small{color:var(--hot)}.controls{display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin:16px 0}input,select,button{color:inherit;border:1px solid #50505a;background:#222329;border-radius:7px;padding:9px 12px;font:inherit}button,select,summary{cursor:pointer}input{flex:1;min-width:150px}.grid{max-height:70vh;overflow:auto;border:1px solid var(--edge);border-radius:12px}table{border-collapse:separate;border-spacing:0;width:100%;text-align:center;font-size:13px;font-variant-numeric:tabular-nums}td,th{border-bottom:1px solid #303136;padding:10px 7px;white-space:nowrap;background:var(--paper)}th{position:sticky;top:0;background:#292a2f;color:#dedce0;z-index:2;font-weight:600}td:first-child,th:first-child{text-align:left;position:sticky;left:0;z-index:1;padding-left:16px}th:first-child{z-index:3}td button{padding:0;border:none;color:var(--hot);background:transparent;text-align:left;font:600 13px Consolas,monospace}td:last-child{text-align:left;min-width:230px;white-space:normal;color:var(--muted)}tr:hover td{background:#28282d}.yes{color:var(--cool);font-weight:bold}.na{color:#87898f}details{padding:12px 0}summary{color:var(--hot)}details p{margin-top:12px}dialog{max-width:min(780px,94vw);width:100%;color:inherit;background:#1c1d21;border:1px solid #55555c;border-radius:16px;padding:24px}dialog::backdrop{background:#080809b8}dialog button{float:right}pre{font:13px/1.55 Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;color:#d5e5db}.legend{font-size:13px}button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:2px solid var(--hot);outline-offset:3px}
</style></head><body>
<header><img width="54" height="54" alt="" src="data:image/svg+xml;base64,${mascot}"><div><div class="brand">Chefo / Verification</div><small>${ver}</small></div></header>
<h1>Language compatibility</h1>
<p>${esc(preamble[0])}</p>
<div class="stats">${[1,7,8,9,11,12,13].map(i=>'<div class="stat"><small>'+['Suggestions','Syntax checks','Lint or type','Quick actions','On save','On paste','On type'][[1,7,8,9,11,12,13].indexOf(i)]+'</small><b>'+totals[i][1]+' <small> / '+rows.length+'</small></b></div>').join('')}</div>
<p>${esc(description)}</p><details><summary>How to read the results</summary><p>${esc(incidentNotes)}</p>${preamble.slice(1).map(s=>'<p>'+esc(s)+'</p>').join('')}</details>
<div class="controls"><input id="q" type="search" placeholder="Search language or requirement" aria-label="Find a language"><select id="feature" aria-label="Feature"><option value="-1">All features</option>${features.map(([name],i)=>'<option value="'+i+'">'+esc(name)+'</option>').join('')}</select><select id="match" aria-label="Outcome"><option>Observed</option><option>Not demonstrated</option></select><small id="count" aria-live="polite"></small></div>
<p class="legend"><span class="yes">✓</span> Observed &nbsp; · &nbsp; – Not demonstrated &nbsp; · &nbsp; Choose a mode to inspect its test samples and results.</p>
<div class="grid"><table><thead><tr>${header.map(h=>'<th>'+esc(h)+'</th>').join('')}</tr></thead><tbody>${list.map(([id,...cells],i)=>'<tr><td><button data-i="'+i+'">'+esc(id)+'</button></td>'+cells.map(v=>'<td class="'+(v==='✓'?'yes':'na')+'">'+esc(v)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>
<details><summary>Settings and project checks</summary><pre>${esc(JSON.stringify(data.checks,null,2))}</pre></details>
<details><summary>Renderer messages (${data.errors.length})</summary><pre>${esc(data.errors.join('\n\n')||'None recorded')}</pre></details>
<dialog><form method="dialog"><button>Close</button></form><h2></h2><p>Samples are completion prefix, expected label, malformed input, second diagnostic probe, formatting sample and indentation context.</p><pre></pre></dialog>
<script>
const rows = Array.from(document.querySelectorAll('tbody tr')), detail = ${JSON.stringify(rows.map(evidence)).replace(/</g,'\\u003c')};
const q=document.querySelector('#q'),feature=document.querySelector('#feature'),match=document.querySelector('#match'),dialog=document.querySelector('dialog');
function filter(){let count=0;const f=Number(feature.value);for(const row of rows){row.hidden=!row.textContent.toLowerCase().includes(q.value.toLowerCase()) || (f>=0 && row.cells[f+1].classList.contains('yes')!==(match.selectedIndex===0));if(!row.hidden) count++}document.querySelector('#count').textContent=count+' modes';match.disabled=f<0}
q.oninput=feature.onchange=match.onchange=filter;filter();
document.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>{dialog.querySelector('h2').textContent=b.textContent;dialog.querySelector('pre').textContent=JSON.stringify(detail[b.dataset.i],null,2);dialog.showModal()})
</script></body></html>`;
fs.writeFileSync('artifacts/language-compatibility'+(platform?'-'+platform:'')+'.html',html);
