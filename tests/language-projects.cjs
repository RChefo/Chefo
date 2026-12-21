// SPDX-License-Identifier: MIT
// A project with its own ESLint rules plus independent language settings.
const fs = require('node:fs');
const path = require('node:path');
module.exports = async ({config,root,probe,sleep,edit,executablePath,report,persist}) => {
    const check = (name,pass,detail) => {
        report.checks ||= {};
        report.checks[name] = { pass, detail };
        persist();
        console.log(name,pass,JSON.stringify(detail)?.slice(0,240));
        if (!pass) { process.exitCode = 1; }
    };
    const update = async changes => {
        const file = path.join(config,'settings.json');
        const prefs = require('jsonc-parser').parse(fs.readFileSync(file,'utf8'));
        fs.writeFileSync(file,JSON.stringify({...prefs,...changes}));
        await sleep(1100);
    };
    const write = (name,text) => fs.writeFileSync(path.join(root,name),text);
    const open = async (file,id) => {
        write(file,'\n');
        await probe('open',{id,file});
        await sleep(1500);
    };
    const save = async (name,text) => {
        await edit(text,null,null,240);
        await probe('save',{},7500);
        return fs.readFileSync(path.join(root,name),'utf8').replace(/\r/g,'').trim();
    };
    const deps = path.join(path.dirname(executablePath),'resources/app/language-tools/chefo.language-tools/extension/node_modules');
    fs.cpSync(deps,path.join(root,'node_modules'),{recursive:true});
    const version = JSON.parse(fs.readFileSync(path.join(deps,'eslint/package.json'))).version;
    write('package.json',JSON.stringify({name:'sample',private:true,devDependencies:{eslint:version}}));
    write('eslint.config.js','module.exports = [{rules:{"no-alert":"error"}}];\n');
    write('.prettierignore','untouched.js\n');
    await open('local.js','javascript');
    await edit('alert("test");',null,null,600);
    let diagnostics = [];
    for (let i=0; i<18; i++) {
        diagnostics = await probe('diagnostics');
        if (diagnostics.some(d=>/alert/.test(d[1]))) { break; }
        await sleep(400);
    }
    check('localESLint',diagnostics.some(d=>/eslint/i.test(d[0]) && /alert/.test(d[1])),diagnostics);
    check('noDuplicateLint',!diagnostics.some(d=>d[0]==='ESLint (Chefo)'));
    await probe('save');
    const js = 'const x={a:1,b:2}';
    await open('untouched.js','javascript');
    const untouched = await save('untouched.js',js);
    check('prettierIgnore',untouched===js,untouched);
    await update({'[javascript]':{'editor.defaultFormatter':'vscode.typescript-language-features'}});
    await probe('open',{file:'local.js',id:'javascript'});
    await sleep(500);
    const native = await save('local.js',js);
    const prefs = await probe('prefs');
    check('selectFormatter',prefs[3]==='vscode.typescript-language-features' && native!==js,{native,prefs});
    await open('query.sql','sql');
    const sql = 'select id,name from fruit where id=1';
    const first = await save('query.sql',sql);
    await update({'chefo.languages.sqlFormat':false});
    const second = await save('query.sql',sql);
    check('sqlToggle',first!==sql && second===sql,{first,second});
    await open('site.php','php');
    await edit('<?php echo ;',null,null,900);
    const invalid = await probe('diagnostics');
    await update({'chefo.languages.phpSyntax':false});
    const silent = await probe('diagnostics');
    check('phpSyntaxToggle',invalid.some(d=>d[0]==='PHP Parser') && !silent.some(d=>d[0]==='PHP Parser'),{invalid,silent});
    const php = '<?php function add($a,$b){return $a+$b;}';
    const stillFormats = await save('site.php',php);
    check('phpFormatIndependent',stillFormats!==php,stillFormats);
    await open('api.graphql','graphql');
    await edit('query {',null,null,900);
    const syntax = await probe('diagnostics');
    await update({'chefo.languages.graphqlSyntax':false});
    const off = await probe('diagnostics');
    check('graphqlToggle',syntax.some(d=>d[0]==='GraphQL') && !off.some(d=>d[0]==='GraphQL'),{syntax,off});
    await save('api.graphql','query Get { ok }');
};
