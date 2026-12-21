// SPDX-License-Identifier: MIT
import { createHash, createPublicKey, verify } from 'node:crypto';
import { open, readdir, readFile, rmdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { createReadStream } from 'node:fs';
import semver from 'semver';
import publisher from './publisher.json' with { type: 'json' };

export const repository = 'RChefo/Chefo';
export const catalogue = 'https://api.github.com/repos/' + repository + '/releases?per_page=100';
type Asset = {name: string; size: number; digest: string; state: string};
type Release = {tag_name: string; draft: boolean; prerelease: boolean; assets: Asset[]};
export type Offer = {version: string; notes: string; size: number; sha256: string; url: string};

export function installer(version: string, platform: string, arch: string): string {
    if (platform === 'win32' && arch === 'x64') { return 'Chefo-Setup-' + version + '-x64.exe'; }
    if (platform === 'darwin' && ['arm64','x64'].includes(arch)) { return 'Chefo-' + version + '-mac-' + arch + '.dmg'; }
    throw Error('Unsupported Chefo platform');
}

export function select(releases: Release[], current: string, preview: boolean) {
    return releases.filter(r => {
        const version = r.tag_name.slice(1);
        return !r.draft && r.tag_name.startsWith('v') && semver.valid(version) === version &&
            (preview || (!r.prerelease && !semver.prerelease(version))) && semver.gt(version,current) &&
            r.assets.some(a => a.name === 'chefo-update.json' && a.state === 'uploaded');
    }).sort((a,b) => semver.rcompare(a.tag_name.slice(1),b.tag_name.slice(1)))[0];
}

export function assetUrl(release: Release, name: string): string {
    return 'https://github.com/' + repository + '/releases/download/' + release.tag_name + '/' + name;
}

// Never use a server-supplied installer URL, program, argument or target directory.
export function authenticate(envelope: {payload: string; signature: string}, release: Release,
    platform: string, arch: string, key = publisher): Offer {
    const bytes = Buffer.from(envelope.payload,'base64');
    if (!verify(null, bytes, createPublicKey({ key, format:'jwk' }), Buffer.from(envelope.signature,'base64'))) {
        throw Error('Publisher signature failed');
    }
    const data = JSON.parse(bytes.toString('utf8'));
    if (data.product !== 'com.rchefo.chefo' || data.version !== release.tag_name.slice(1) ||
        semver.valid(data.version) !== data.version || typeof data.notes !== 'string' || !data.notes.trim()) {
        throw Error('Release identity mismatch');
    }
    const name = installer(data.version,platform,arch);
    const matches = data.files.filter((f: {name:string}) => f.name === name);
    const asset = release.assets.find(a => a.name === name && a.state === 'uploaded');
    const file = matches[0];
    if (!asset || matches.length !== 1 || !Number.isSafeInteger(file.size) || file.size < 1 ||
        file.size !== asset.size || !/^[a-f0-9]{64}$/.test(file.sha256) || asset.digest !== 'sha256:'+file.sha256) {
        throw Error('Release asset mismatch');
    }
    return {version:data.version,notes:data.notes,size:file.size,sha256:file.sha256,url:assetUrl(release,name)};
}

export async function download(response: Response, target: string, offer: Offer, signal: AbortSignal,
    progress: (percent:number)=>void): Promise<void> {
    if (response.status !== 200 || !response.body) { throw Error('Package request failed'); }
    const stream = response.body.getReader();
    const handle = await open(target,'wx',0o600);
    let received = 0, last = -1;
    try {
        while (true) {
            signal.throwIfAborted();
            const {done, value} = await stream.read();
            if (done) { break; }
            received += value.length;
            if (received > offer.size) { throw Error('Unexpected download length'); }
            await handle.writeFile(value);
            const percent = Math.floor(received*100/offer.size);
            if (percent !== last) { progress(percent); last=percent; }
        }
        if (received !== offer.size) { throw Error('Incomplete package'); }
        await handle.sync();
    } finally {
        await handle.close();
        await stream.cancel().catch(()=>undefined);
    }
}

export async function verifyPackage(file: string, offer: Offer, signal: AbortSignal): Promise<void> {
    const hash=createHash('sha256');
    for await (const bytes of createReadStream(file,{signal})) { hash.update(bytes); }
    if (hash.digest('hex') !== offer.sha256) { throw Error('Package verification failed'); }
}

// A running Windows helper cannot delete itself. Retire completed handoffs
// after the restart, never traversing a recovery tree or an active mount.
export async function cleanupFinished(parent: string): Promise<void> {
    const allowed = new Set(['prepared', 'approved', 'finished', 'chefo-helper.exe']);
    for (const item of await readdir(parent, { withFileTypes: true })) {
        if (!item.isDirectory() || !/^\.chefo-update-[a-zA-Z0-9]{6}$/.test(item.name)) { continue; }
        const folder = join(parent, item.name);
        try {
            const entries = await readdir(folder, { withFileTypes: true });
            if (!entries.every(e => (e.isFile() && allowed.has(e.name)) || (e.isDirectory() && e.name === 'image'))) { continue; }
            const names = new Set(entries.map(e => e.name));
            if (!['approved', 'prepared', 'finished'].every(name => names.has(name))) { continue; }
            if (await readFile(join(folder, 'finished'), 'utf8') !== 'done' ||
                !semver.valid(await readFile(join(folder, 'prepared'), 'utf8'))) { continue; }
            if (names.has('image')) { await rmdir(join(folder, 'image')); }
            for (const name of ['chefo-helper.exe', 'approved', 'prepared', 'finished']) {
                if (names.has(name)) { await unlink(join(folder, name)); }
            }
            await rmdir(folder);
        } catch { /* Locked files or another instance can delay cleanup. */ }
    }
}
