// SPDX-License-Identifier: MIT
// Build on Windows x64 or a matching native macOS host. No extension downloads or npm install at first launch.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import pins from '../configs/language-tools.json' with { type: 'json' };
const cache = 'vendor/language-cache';
const plugins = 'vendor/language-tools';
const native = path.resolve('vendor/native');
const mkdir = dir => fs.mkdirSync(dir, { recursive: true });
const read = name => JSON.parse(fs.readFileSync(name));
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
[cache, plugins, native, native + '/bin'].forEach(mkdir);
const mac = process.platform === 'darwin';
const overrides = mac ? read('configs/darwin-' + process.arch + '.json') : {};
const exe = mac ? '' : '.exe';
for (const [id, original] of Object.entries(pins)) {
    const pin = { ...original, ...overrides[id] };
    const file = path.join(cache, path.basename(pin.url));
    if (!fs.existsSync(file)) {
        const response = await fetch(pin.url);
        if (!response.ok) { throw Error(id + ' download failed ' + response.status); }
        fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
    }
    if (hash(file) !== pin.sha256) { throw Error('Checksum mismatch for ' + id); }
    if (id === 'rustfmt' || id === 'rustc') {
        // rustfmt for MSVC loads its matching compiler driver. Do not advertise a full Rust SDK.
        const target = path.join(native, 'rustfmt');
        const prefix = path.join(cache, path.basename(file,'.tar.xz'));
        const notices = path.join(target, 'notices', id);
        mkdir(notices);
        mkdir(path.join(target,'bin'));
        if (!fs.existsSync(prefix + '/LICENSE-MIT')) { execFileSync('tar',['-xf',file,'-C',cache]); }
        const dir = id === 'rustfmt' ? 'rustfmt-preview' : 'rustc';
        const bin = path.join(prefix, dir, mac && id === 'rustc' ? 'lib' : 'bin');
        const files = id === 'rustfmt' ? ['rustfmt'+exe,'cargo-fmt'+exe] :
            fs.readdirSync(bin).filter(f=>/^(?:rustc_driver-.*\.dll|lib.*\.dylib)$/.test(f));
        if (!files.length) { throw Error('Missing Rust driver'); }
        const output = path.join(target,mac && id === 'rustc' ? 'lib' : 'bin');
        mkdir(output);
        for (const name of files) { fs.copyFileSync(path.join(bin,name),path.join(output,name)); }
        for (const name of ['LICENSE-MIT','LICENSE-APACHE','COPYRIGHT','git-commit-hash']) {
            if (fs.existsSync(path.join(prefix,name))) { fs.copyFileSync(path.join(prefix,name),path.join(notices,name)); }
        }
        if (id === 'rustc') {
            fs.cpSync(path.join(prefix,dir,'share/doc/rust'),notices,{recursive:true});
        }
        continue;
    }
    if (id === 'shfmt') {
        fs.copyFileSync(file, native + '/bin/shfmt'+exe);
        if (mac) { fs.chmodSync(native + '/bin/shfmt',0o755); }
        continue;
    }
    const vsix = file.endsWith('.vsix');
    const target = vsix ? path.join(plugins, id) : native;
    mkdir(target);
    const marker = path.join(cache, pin.sha256 + '.ready');
    if (!fs.existsSync(marker) || !fs.existsSync(path.join(target,
        vsix ? 'extension/package.json' : id === 'go-sdk' ? 'go/bin/go'+exe : 'clangd_' + pin.version + '/bin/clangd'+exe))) {
        execFileSync('tar', ['-xf', file, '-C', target]);
        fs.writeFileSync(marker, id);
    }
    if (vsix) {
        const pkg = read(target + '/extension/package.json');
        if ((pkg.publisher + '.' + pkg.name).toLowerCase() !== id.toLowerCase() || pkg.version !== pin.version) {
            throw Error('Unexpected VSIX identity for ' + id);
        }
    }
    console.log('Verified', id, pin.version);
}
execFileSync(path.join(native,'rustfmt/bin/rustfmt'+exe), ['--version'], { stdio:'inherit' });
if (process.argv.includes('--extract')) { process.exit(0); }
const gopls = 'v0.25.0';
const root = path.join(native, 'go');
const go = path.join(root, 'bin', 'go'+exe);
const gopath = path.resolve(cache, 'gopath');
const env = { ...process.env, GOROOT: root, GOPATH: gopath, GOBIN: path.join(native, 'bin'),
    GOTOOLCHAIN: 'local', GOWORK: 'off', GOENV: 'off', GOSUMDB: 'sum.golang.org' };
const server = path.join(native, 'bin', 'gopls'+exe);
if (!fs.existsSync(server) || !execFileSync(server, ['version'], { env, encoding: 'utf8' }).includes(gopls) ||
    !fs.existsSync(native + '/gopls-notices.txt')) {
    execFileSync(go, ['install', 'golang.org/x/tools/gopls@' + gopls], { env, stdio: 'inherit' });
    const info = execFileSync(go, ['version', '-m', server], { encoding: 'utf8', env });
    const notices = [info.replace(server, 'gopls'+exe)];
    for (const [, name, version] of info.matchAll(/^\s*(?:mod|dep)\t([^\t]+)\t([^\t]+)/gm)) {
        const dir = path.join(gopath, 'pkg/mod', name.replace(/[A-Z]/g, c => '!' + c.toLowerCase()) + '@' + version.trim());
        for (const file of fs.readdirSync(dir).filter(f => /^(license|notice)/i.test(f))) {
            if (fs.statSync(path.join(dir, file)).isFile()) { notices.push(name, fs.readFileSync(path.join(dir, file), 'utf8')); }
        }
    }
    fs.writeFileSync(native + '/gopls-notices.txt', notices.join('\n'));
}
if (mac) {
    // vscode-go otherwise downloads this helper into the sealed app on first activation.
    const bin = path.resolve(plugins, 'golang.go/extension/bin');
    const version = 'v' + pins['golang.go'].version;
    const helper = path.join(bin, 'vscgo');
    mkdir(bin);
    execFileSync(go, ['install', '-trimpath', 'github.com/golang/vscode-go/vscgo@' + version],
        { env:{...env,GOBIN:bin}, stdio:'inherit' });
    const info = execFileSync(go, ['version','-m',helper], {encoding:'utf8',env});
    if (!info.includes('github.com/golang/vscode-go/vscgo') || !info.includes('\t'+version+'\t')) { throw Error('Unexpected vscgo version'); }
    const notices = [info.replace(helper,'vscgo')];
    for (const [,name,ver] of info.matchAll(/^\s*(?:mod|dep)\t([^\t]+)\t([^\t]+)/gm)) {
        const mod = path.join(gopath,'pkg/mod',name.replace(/[A-Z]/g,c=>'!'+c.toLowerCase())+'@'+ver.trim());
        for (const file of fs.readdirSync(mod).filter(f=>/^(license|notice)/i.test(f))) {
            if (fs.statSync(path.join(mod,file)).isFile()) { notices.push(name,fs.readFileSync(path.join(mod,file),'utf8')); }
        }
    }
    fs.writeFileSync(native+'/vscgo-notices.txt',notices.join('\n'));
}
const dest = plugins + '/chefo.language-tools/extension';
mkdir(dest);
fs.copyFileSync('tools/languages/extension.vsixmanifest', plugins + '/chefo.language-tools/extension.vsixmanifest');
for (const f of ['package.json', 'index.js', 'package-lock.json', 'svg-configuration.json']) { fs.copyFileSync('tools/languages/' + f, dest + '/' + f); }
const lock = hash(dest + '/package-lock.json');
if (!fs.existsSync(dest + '/node_modules/eslint') || !fs.existsSync(cache + '/' + lock)) {
    execFileSync(mac ? 'npm' : 'cmd.exe', mac ? ['ci','--omit=dev','--ignore-scripts','--no-fund','--no-audit','--workspaces=false'] : ['/d', '/c', 'npm ci --omit=dev --ignore-scripts --no-fund --no-audit --workspaces=false'],
        { cwd: dest, stdio: 'inherit' });
    fs.writeFileSync(cache + '/' + lock, lock);
}
const notices = [];
for (const [relative, pkg] of Object.entries(read(dest + '/package-lock.json').packages)) {
    if (!relative) { continue; }
    const dir = path.join(dest, relative);
    if (!fs.existsSync(dir)) { continue; }
    notices.push(relative + ' ' + pkg.version + ' ' + pkg.license);
    for (const f of fs.readdirSync(dir).filter(f => /^(license|notice|copying)/i.test(f))) {
        if (fs.statSync(path.join(dir, f)).isFile()) { notices.push(fs.readFileSync(path.join(dir, f), 'utf8')); }
    }
}
fs.writeFileSync(dest + '/THIRD-PARTY.txt', notices.join('\n'));
