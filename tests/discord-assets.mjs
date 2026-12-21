// SPDX-License-Identifier: MIT
// Public registration and CDN checks only. Never enables activity sharing.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { applicationId, art } from '../theia-extensions/discord/lib/common/activity.js';

const manifest = JSON.parse(fs.readFileSync('discord-assets/manifest.json'));
const endpoint = 'https://discord.com/api/v10/';
const cdn = 'https://cdn.discordapp.com/';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function get(url) {
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
        if (response.ok) { return response; }
        if (response.status !== 429) { throw Error('HTTP ' + response.status); }
        const wait = Math.min(60000, Math.max(2000, Number(response.headers.get('Retry-After')) * 1000));
        await new Promise(resolve => setTimeout(resolve, wait));
    }
    throw Error('Rate limited');
}

const registration = await (await get(endpoint + 'applications/' + applicationId + '/rpc')).json();
assert.equal(registration.id, applicationId);
assert.equal(registration.name, 'Chefo');
const entries = await (await get(endpoint + 'oauth2/applications/' + applicationId + '/assets')).json();
assert.ok(Array.isArray(entries));
const local = new Map(manifest.map(({ key, filename }) => [key, hash(fs.readFileSync('discord-assets/' + filename))]));
const queue = entries.slice();
const results = [];
await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
        const { name: key, id } = queue.shift();
        const result = { key, id };
        try {
            const url = cdn + 'app-assets/' + applicationId + '/' + id + '.png?size=1024';
            const bytes = Buffer.from(await (await get(url)).arrayBuffer());
            result.sha256 = hash(bytes);
            result.match = result.sha256 === local.get(key);
        } catch (error) {
            result.error = error.message;
        }
        results.push(result);
    }
}));
const rows = manifest.map(({ key, usage, filename }) => {
    const assets = results.filter(entry => entry.key === key).sort((a, b) => a.id.localeCompare(b.id));
    const verdict = !assets.length ? 'missing' : assets.some(x => x.error) ? 'unverified' :
        assets.every(x => x.match) ? 'matched' : 'different';
    return { key, usage, filename, verdict, sha256: local.get(key), assets };
});
const summary = {
    applicationId, name: registration.name, checkedAt: new Date().toISOString(),
    applicationIconSet: Boolean(registration.icon), entries: entries.length,
    unique: new Set(entries.map(entry => entry.name)).size,
    duplicates: entries.length - new Set(entries.map(entry => entry.name)).size,
    unexpected: entries.filter(entry => !local.has(entry.name)).map(entry => entry.name),
    counts: Object.fromEntries(['matched', 'missing', 'different', 'unverified'].map(status =>
        [status, rows.filter(row => row.verdict === status).length]))
};
fs.mkdirSync('artifacts', { recursive: true });
fs.writeFileSync('artifacts/discord-registry.json', JSON.stringify({ ...summary, rows }, null, 2) + '\n');
console.log(summary);
if (!registration.icon || summary.duplicates || summary.unexpected.length ||
    rows.some(row => row.verdict !== 'matched' && ![art.app, art.cover].includes(row.key))) {
    process.exitCode = 1;
}
