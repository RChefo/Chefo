// SPDX-License-Identifier: MIT
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const json = require('jsonc-parser');

const allowed = /^(?:editor\.(?:fontFamily|fontSize|fontWeight|fontLigatures|fontVariations|lineHeight|letterSpacing|tabSize|insertSpaces|detectIndentation|wordWrap|wordWrapColumn|lineNumbers|rulers|renderWhitespace|renderControlCharacters|formatOnSave|formatOnPaste|formatOnType|defaultFormatter|autoIndent|autoClosingQuotes|autoClosingBrackets|cursorBlinking|cursorStyle|cursorWidth|smoothScrolling|mouseWheelZoom|suggestOnTriggerCharacters|quickSuggestions|bracketPairColorization\.enabled|minimap\.enabled|stickyScroll\.enabled|guides\.indentation|parameterHints\.enabled)|workbench\.(?:editor\.enablePreview|editor\.showTabs|sideBar\.location)|breadcrumbs\.enabled|files\.(?:autoSave|autoSaveDelay|trimTrailingWhitespace|trimFinalNewlines|insertFinalNewline|eol|encoding)|prettier\.(?:semi|tabWidth|singleQuote|printWidth|useTabs|trailingComma)|cSpell\.enabled|errorLens\.enabled)$/;
const themes = ['workbench.iconTheme','workbench.colorTheme'];
function select(settings,opts) {
    const result = {};
    for (const [key,value] of Object.entries(settings||{})) {
        if (opts.themes && themes.includes(key) && typeof value === 'string') { result[key] = value; }
        if (!opts.settings) { continue; }
        if (allowed.test(key) && /^(boolean|number|string)$/.test(typeof value)) { result[key] = value; }
        if (key==='editor.rulers' && Array.isArray(value) && value.every(Number.isInteger)) { result[key]=value; }
        if (key==='editor.quickSuggestions' && value && typeof value==='object') {
            result[key]=Object.fromEntries(Object.entries(value).filter(([k,v])=>['other','comments','strings'].includes(k) && [true,false,'on','off','inline'].includes(v)));
        }
        if (/^(?:\[[\w.+-]+\])+$/.test(key) && value && typeof value==='object') {
            const subset=select(value,{settings:true});
            if (Object.keys(subset).length) { result[key]=subset; }
        }
    }
    return result;
}
function profile(input,opts) {
    const keys = opts.shortcuts && Array.isArray(input.shortcuts) ? input.shortcuts : [];
    const ids = opts.extensions && Array.isArray(input.extensions) ? input.extensions : [];
    return {version:1,settings:select(input.settings,opts),
        shortcuts:keys.filter(k=>k && k.args===undefined && typeof (k.keybinding||k.key)==='string' &&
            typeof k.command==='string' && (!k.when || typeof k.when==='string'))
            .map(k=>({keybinding:k.keybinding||k.key,command:k.command,...(k.when?{when:k.when}:{})})),
        extensions:[...new Set(ids.filter(id=>typeof id==='string' && /^[\w-]+\.[\w-]+$/.test(id)).map(id=>id.toLowerCase()))].sort()};
}
async function read(file,fallback) {
    let raw;
    try { raw=await fs.readFile(file,'utf8'); }
    catch (e) { if (e.code==='ENOENT' && fallback!==undefined) { return {raw:'',value:fallback}; } throw e; }
    const errors=[];
    const value=json.parse(raw.replace(/^\uFEFF/,' '),errors,{allowTrailingComma:true});
    if (errors.length || value===undefined) { throw Error('Invalid JSON in '+path.basename(file)); }
    return {raw,value};
}
async function write(file,content,expected) {
    const temp=file+'.'+randomUUID()+'.tmp';
    try {
        await fs.writeFile(temp,content,{mode:0o600,flag:'wx'});
        const latest=await fs.readFile(file,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e;});
        if (latest!==expected) { throw Error('The destination changed during review. Try again.'); }
        await fs.rename(temp,file);
    } finally { await fs.unlink(temp).catch(()=>{}); }
}
async function plan(dir,incoming,replace) {
    const changes=[];
    for (const [name,items,empty] of [['settings.json',incoming.settings,{}],['keymaps.json',incoming.shortcuts,[]]]) {
        if (!Object.keys(items).length) { continue; }
        const file=path.join(dir,name);
        const {raw,value}=await read(file,empty);
        if (!value || typeof value!=='object' || Array.isArray(value)!==Array.isArray(empty)) { throw Error('Invalid '+name); }
        let text=raw||JSON.stringify(empty);
        const apply=(key,v)=>{text=json.applyEdits(text,json.modify(text,[key],v,{formattingOptions:{insertSpaces:true,tabSize:4}}));};
        if (Array.isArray(empty)) {
            for (const k of items) {
                const index=value.findIndex(v=>(v.keybinding||v.key)===k.keybinding && v.when===k.when);
                if (index===-1 || replace) {
                    apply(index,k);
                    if(index===-1) { value.push(k); } else { value[index]=k; }
                }
            }
        } else {
            for (const [key,v] of Object.entries(items)) {
                if (replace || !Object.hasOwn(value,key)) { apply(key,v); }
            }
        }
        if(text!==raw) { changes.push({file,text,raw}); }
    }
    return changes;
}
async function commit(dir,changes) {
    const backup=path.join(dir,'profile-backups',randomUUID());
    await fs.mkdir(backup,{recursive:true,mode:0o700});
    // Check all reviewed files before touching any of them. Repeat the check
    // at each rename to catch edits made while the backup is being written.
    for (const c of changes) {
        const latest=await fs.readFile(c.file,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e;});
        if(latest!==c.raw) { throw Error('The destination changed during review. Try again.'); }
    }
    for(const c of changes) {
        await fs.writeFile(path.join(backup,path.basename(c.file)),c.raw || (c.file.endsWith('keymaps.json')?'[]':'{}'),{mode:0o600});
    }
    for(const c of changes) { await write(c.file,c.text,c.raw); }
    return backup;
}
module.exports={read,write,plan,commit,profile};
