// SPDX-License-Identifier: MIT
// Collect only the synthetic benchmark data from one completed comparison job.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [directory,run,base='1.5.0-beta.4',next='1.5.0-beta.7']=process.argv.slice(2);
assert.match(run,/^\d+$/);
const read=name=>JSON.parse(fs.readFileSync(path.join(directory,name+'.json')));
const before=read('installed-'+base),after=read('installed-'+next);
const output='docs/benchmarks/1.5/native';
const platform=after.platform+'-'+after.arch;
assert.ok(['win32-x64','darwin-arm64','darwin-x64'].includes(platform));
function attach(data,id,version){
    const session=read(id+'installed-session');
    assert.equal(data.version,version);
    assert.equal(session.version,version);
    assert.equal(session.platform+'-'+session.arch,platform);
    assert.equal(session.completed,true);
    assert.ok(session.saves>0);
    assert.deepEqual(session.pageErrors,[]);
    data.session={minutes:session.minutes,metrics:session.metrics,opens:session.events.map(row=>row.openMs),
        saves:session.saves,pageErrors:session.pageErrors,externalHostCount:session.externalHosts.length};
}
attach(before,'before-',base);
attach(after,'',next);
assert.equal(before.session.minutes,after.session.minutes);
const host=read('installed-host');
assert.equal(host.version,next);
assert.equal(host.services.loaded,true);
assert.equal(host.services.sourceAdapter,false);
assert.equal(host.services.revisions,true);
const doc={run,before,after,host:host.services};
const paired='paired-'+platform+'.json';
console.log(paired,after.samples.map(r=>r.trace));
fs.writeFileSync(path.join(output,paired),JSON.stringify(doc)+'\n');
if(fs.existsSync(path.join(directory,'manifests-'+platform+'.json'))){
    const manifests=read('manifests-'+platform);
    fs.writeFileSync(path.join(output,'manifests-'+platform+'.json'),JSON.stringify(manifests,null,2)+'\n');
}
