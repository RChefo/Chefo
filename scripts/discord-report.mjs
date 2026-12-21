// SPDX-License-Identifier: MIT
// Produce a standalone report for the account owner. Only public asset data and test outcomes.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const out = process.argv[2] ?? 'artifacts';
const registry = read('artifacts/discord-registry.json');
const manifest = read('discord-assets/manifest.json');
const full = read('artifacts/layout-client-full.json');
const media = read('artifacts/discord-media.json');
const cursor = read('artifacts/layout-client-line.json');
if (!cursor.cleared || cursor.applicationId !== registry.applicationId || cursor.results.length !== 4 ||
    !cursor.results.every(x => x.accepted && x.detailsEcho && x.nameEcho && x.tooltipsEcho && x.timerEcho && x.stateEcho)) {
    throw Error('Check line and file visibility results');
}
if (!full.cleared || full.applicationId !== registry.applicationId || media.applicationId !== registry.applicationId) {
    throw Error('Check client results');
}
const confirmed = new Set(media.media.filter(r => r.ok).map(r => r.key));
const live = full.results.filter(r => r.large === 'id confirmed' && r.accepted && r.detailsEcho && r.nameEcho)
    .map(r => r.key ?? 'file');
if (media.overlay) { live.push('chefo_app'); }
const escape = str => String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const image = file => 'data:image/png;base64,' + fs.readFileSync('discord-assets/' + file).toString('base64');
const rows = registry.rows.map(row => {
    const { credit } = manifest.find(x => x.key === row.key);
    if (row.sha256 !== createHash('sha256').update(fs.readFileSync('discord-assets/' + row.filename)).digest('hex')) {
        throw Error('Registry must be rechecked before reporting ' + row.filename);
    }
    const action = row.verdict === 'missing' ? 'Upload' : row.verdict === 'different' ? 'Replace' :
        row.verdict === 'unverified' ? 'Recheck' : 'Matches';
    const isLive = live.includes(row.key) || confirmed.has(row.key);
    const source = credit ? credit.library + ' / ' + credit.mark : 'Chefo';
    const client = confirmed.has(row.key) ? 'Discord PNG verified' : live.includes(row.key) ? 'Client ID verified' :
        row.key === 'chefo_ember' || row.key === 'invite_cover' ? 'Outside card' : 'Unverified';
    return { ...row, action, source, credit, isLive, client };
});
fs.mkdirSync(out, { recursive: true });
const csv = [['Key', 'Filename', 'Usage', 'Source', 'Source URL', 'License', 'Registry', 'Entries', 'Action', 'Client ID', 'Local SHA-256'],
    ...rows.map(r => [r.key, r.filename, r.usage, r.source, r.credit?.source ?? '', r.credit?.license ?? 'MIT',
        r.verdict, r.assets.length, r.action, r.client, r.sha256])];
fs.writeFileSync(path.join(out, 'discord-audit.csv'), csv.map(row => row.map(v => '"' + String(v).replaceAll('"','""') + '"').join(',')).join('\r\n') + '\r\n');
const { matched, missing, different } = registry.counts;
const head = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Chefo · Discord verification</title>
<style>
.preview{display:flex;gap:24px;align-items:center;flex-wrap:wrap;padding:24px;background:#24242b;border-radius:16px;margin:18px 0}
.pair{position:relative;width:94px;height:94px}
.large{width:100%;border-radius:16%}
.overlay{position:absolute;bottom:-4px;right:-6px;width:42%}
.title{font-weight:700;font-size:19px}
select{font:inherit;margin-left:auto;max-width:100%;color:inherit;background:#18191e;border:1px solid #87746a;border-radius:8px;padding:9px}

*{box-sizing:border-box}body{margin:0;background:#18191e;color:#f6f1e7;font:15px/1.54 'Segoe UI',sans-serif}main{max-width:1180px;margin:auto;padding:4vw 3vw}header{display:flex;gap:19px;align-items:center}h1,h2,p{margin:0 0 12px}h1{font-size:clamp(27px,4vw,44px);line-height:1.15;letter-spacing:-1px}h2{font-size:21px;margin-top:26px}header img{width:79px}small,code,p{color:#c3bfbd}small{font-size:13px}article{margin:20px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:12px}article>div{background:#26262e;padding:14px 22px;border-radius:15px}b{color:#ffab7b;font-size:26px;display:block}nav{position:sticky;top:0;background:#18191efc;padding:15px 0;display:flex;gap:8px;flex-wrap:wrap}button,input{border:1px solid #77737b;border-radius:22px;background:#25262e;color:inherit;font:inherit;padding:7px 16px}button{cursor:pointer}button[aria-pressed=true]{background:#ffad7a;color:#211e25;border-color:#ffad7a}input{min-width:180px;flex:1}a{color:#ffbc92}section{display:grid;gap:6px}section>div{background:#222329;display:grid;grid-template-columns:66px minmax(180px,1.4fr) 1fr 1fr;gap:16px;align-items:center;padding:14px;border-radius:9px;overflow-wrap:anywhere}section img{width:62px;max-height:62px;object-fit:contain}span,small{display:block}strong{font-family:Consolas,monospace;font-weight:600}em{font-style:normal;color:#ffc199}div[data-action=Matches] em{color:#91dfb4}[hidden]{display:none}output{font-variant-numeric:tabular-nums}footer{margin:20px 0;color:#bfbcb8}@media(max-width:740px){section>div{grid-template-columns:66px 1fr}section>div>div:nth-last-child(-n+2){grid-column:2}nav{position:static}}@media print{body,section>div,article>div{background:white;color:black}nav{display:none}section>div{break-inside:avoid}small,p,code,b,a,em{color:#222}}
</style><main><header><img alt="" src="${image('chefo_app.png')}"><div><h1>Discord verification</h1>
<small>Chefo 1.1.1 · ${registry.applicationId} · ${registry.checkedAt.replace('T',' ').slice(0,19)} UTC</small></div></header>
<article><div><b>${matched}</b>Matching keys</div><div><b>${different}</b>Outdated keys</div><div><b>${missing}</b>Missing keys</div><div><b>${registry.duplicates}</b>Extra copies</div></article>
<h2>Live activity and portal assets</h2>
<div class="preview" aria-label="Local layout preview">
<div class="pair"><img class="large" src="${image('lang_javascript.png')}" alt="Programming language"><img class="overlay" src="${image('chefo_app.png')}" alt="Ember"></div><div><small>Local preview · synthetic data</small><span class="title">Visual Studio Code</span><span id="activity">Editing demo.js - Line 42</span><span>In Chefo</span></div><select aria-label="Preview language">${manifest.filter(x=>x.languageId).map(x=>'<option value="'+escape(x.key)+'">'+escape(x.usage.replace(' large image',''))+'</option>').join('')}</select></div>
<p>Discord acknowledged ${media.acknowledged} of ${media.updates} synthetic updates with the expected name, two text lines, tooltip text and timer visibility. Its image proxy served ${media.exact} byte-identical 1024 × 1024 PNGs across ${media.media.length} language and fallback keys. The transparent mascot overlay ${media.overlay?'matched every response':'needs verification'}. Discord acknowledged clearing after the cycle.</p>
<p>The separate file and line privacy test passed all four combinations. Discord accepted ${cursor.results.map(x => '<strong>' + escape(x.fields.details) + '</strong>').join(', ')}. It acknowledged the clear. The installed editor test covered keyboard and mouse navigation, rapid tab changes, project switching and elapsed time continuity. The accompanying verification report describes the measured intervals.</p>
<p>Compared ${registry.entries} uploaded PNGs across ${registry.unique} distinct keys with the corrected local pack. Each match is a full-resolution SHA-256 match. The pictures below are the proposed artwork. The portal still has old or absent artwork. Chefo uses versioned, public PNGs for language images and the existing transparent chefo_app asset for the small overlay.</p>
<p>Discord acknowledged editing, debugging, idle, file and workspace activity, restoration after a dropped test connection and explicit clearing. Discord was left running. The computer control tool could not access the Discord window to check active calls or inspect the rendered profile. The card above is an offline preview. The language name is absent from both lines and the image tooltip.</p>

<p>The application icon is ${registry.applicationIconSet ? 'set' : 'unset'}. The invite cover placement is unverified. The icon and cover have separate application settings. Entries marked “extra copy” share a key. Resolve duplicates before final testing.</p>
<h2>Artwork and client results · <output>92</output></h2><nav><input type="search" aria-label="Find an icon" placeholder="Find a language or key">
${['All','Upload','Replace','Matches','Duplicates','Live'].map(x=>`<button aria-pressed="${x === 'All'}">${x}</button>`).join('')}</nav><section>`;
const content = rows.map(r => `<div data-key="${escape(r.key)}" data-action="${r.action}" data-dup="${r.assets.length>1}" data-live="${r.isLive}"><img src="${image(r.filename)}" alt="">
<div><strong>${escape(r.key)}</strong><span>${escape(r.usage)}</span><small>${escape(r.filename)}</small></div>
<div>${r.credit ? '<a href="' + escape(r.credit.source) + '">' + escape(r.source) + '</a>' : 'Chefo'}<small>${escape(r.credit?.license ?? 'MIT')}</small></div>
<div><em>${r.action}${r.assets.length>1?' · extra copy':''}</em><small>${r.client}</small></div></div>`).join('');
const footer = `</section><footer>Source and license details are included in discord-assets.zip. Marks belong to their respective owners.</footer>
<script>
const selector=document.querySelector('select');
const samples=${JSON.stringify(Object.fromEntries(manifest.filter(x=>x.languageId).map(({key,languageId:id})=>[key,({
    javascript:'demo.js',typescript:'index.ts',python:'demo.py',rust:'demo.rs',kotlin:'demo.kt',ruby:'demo.rb',csharp:'demo.cs',
    markdown:'demo.md',shellscript:'demo.sh',powershell:'demo.ps1',dockerfile:'Dockerfile',javascriptreact:'demo.jsx',
    typescriptreact:'demo.tsx',chatagent:'demo.agent.md',clojure:'demo.clj',coffeescript:'demo.coffee',cpp_embedded_latex:'demo.cpp',
    'cuda-cpp':'demo.cu',dockercompose:'compose.yml',dotenv:'.env',fsharp:'demo.fs','git-commit':'COMMIT_EDITMSG','git-rebase':'git-rebase-todo',
    'gradle-build':'build.gradle','gradle-kotlin-dsl':'build.gradle.kts',instructions:'demo.instructions.md',ignore:'.gitignore',jade:'demo.pug',
    'java-properties':'demo.properties','jsx-tags':'demo.jsx',julia:'demo.jl',juliamarkdown:'demo.jmd',latex:'demo.tex',makefile:'Makefile',
    'markdown-math':'demo.md',markdown_latex_combined:'demo.md','objective-c':'demo.m','objective-cpp':'demo.mm',perl:'demo.pl',
    prompt:'demo.prompt.md',razor:'demo.cshtml',restructuredtext:'demo.rst','search-result':'demo.code-search',shaderlab:'demo.shader',
    snippets:'demo.code-snippets',plaintext:'demo.txt',code:'demo.unknown',bibtex:'demo.bib'
})[id] ?? 'demo.'+id])))};

selector.onchange=()=>{
 document.querySelector('.large').src=document.querySelector('[data-key="'+selector.value+'"] img').src;
 document.getElementById('activity').textContent='Editing '+samples[selector.value]+' - Line 42';
};
const buttons = document.querySelectorAll('button'), search = document.querySelector('input');
let filter='All';
function show() {
 let count=0;
 for(const item of document.querySelectorAll('section>div')) {
 const ok=filter==='All'||filter===item.dataset.action||(filter==='Duplicates'&&item.dataset.dup==='true')||(filter==='Live'&&item.dataset.live==='true');
 item.hidden=!ok||!item.textContent.toLowerCase().includes(search.value.trim().toLowerCase());
 if(!item.hidden) count++;
 }
 document.querySelector('output').value=count;
}
search.oninput=show;
buttons.forEach(button=>button.onclick=()=>{buttons.forEach(b=>b.setAttribute('aria-pressed',String(button===b)));filter=button.textContent;show()});
</script></main></html>`;
fs.writeFileSync(path.join(out, 'Discord verification.html'), head + content + footer);
