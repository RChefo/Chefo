// SPDX-License-Identifier: MIT
// Verify the bytes actually served by Discord for public images returned by the local client.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { applicationId, art, languageImage, title } from '../theia-extensions/discord/lib/common/activity.js';

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const snapshot = read('artifacts/layout-client-full.json');
assert.equal(snapshot.applicationId, applicationId);
assert.equal(snapshot.cleared, true);
const registry = read('artifacts/discord-registry.json');
const manifest = read('discord-assets/manifest.json');
const sources = new Map(snapshot.results.filter(row => row.image).map(row => [row.key, row.image]));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const queue = manifest.filter(asset => asset.languageId);
const media = [];
async function download(url) {
    for (let i = 0; i < 3; i++) {
        const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
        if (r.ok) { return Buffer.from(await r.arrayBuffer()); }
        if (r.status !== 429 && r.status < 500) { throw Error(String(r.status)); }
        await new Promise(resolve => setTimeout(resolve, 3000));
    }
    throw Error('CDN unavailable');
}
await Promise.all(Array.from({ length: 3 }, async () => {
    while (queue.length) {
        const item = queue.shift();
        const result = { key: item.key, ok: false };
        try {
            const relative = sources.get(item.key);
            const expected = languageImage(item.languageId).replace('https://', 'https/');
            if (!relative || !/^external\/[A-Za-z0-9_-]+\/https\//.test(relative) || !relative.endsWith('/' + expected)) {
                throw Error('Missing or unexpected image URL');
            }
            const url = 'https://media.discordapp.net/' + relative;
            const received = await download(url);
            result.sha256 = digest(received);
            result.ok = received.equals(fs.readFileSync('discord-assets/' + item.filename));
            result.width = received.readUInt32BE(16);
            result.height = received.readUInt32BE(20);
        } catch (error) { result.error = error.message; }
        media.push(result);
    }
}));
const mascot = registry.rows.find(row => row.key === art.app);
const overlay = mascot.verdict === 'matched' && snapshot.results.every(result => result.small === 'id confirmed');
const summary = {
    checkedAt: new Date().toISOString(), applicationId, expectedName: title, updates: snapshot.results.length,
    acknowledged: snapshot.results.filter(x => x.accepted && x.nameEcho && x.tooltipsEcho && x.stateEcho && x.detailsEcho && x.timerEcho).length,
    overlay, cleared: snapshot.cleared, exact: media.filter(r => r.ok).length,
    media: media.sort((a,b) => a.key.localeCompare(b.key))
};
fs.writeFileSync('artifacts/discord-media.json', JSON.stringify(summary, null, 2) + '\n');
console.log('Accepted', summary.acknowledged, '/', summary.updates, 'Mascot', overlay, 'Exact PNGs', summary.exact, '/', media.length);
assert.equal(summary.acknowledged, summary.updates);
assert.ok(overlay);
assert.equal(media.length, sources.size);
assert.ok(media.every(r => r.ok && r.width === 1024 && r.height === 1024));
