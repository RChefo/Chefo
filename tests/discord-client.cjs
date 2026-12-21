// SPDX-License-Identifier: MIT
// Opt-in synthetic checks against the *real* Windows Discord desktop pipe.
// No Discord responses or user information are written to disk.
const fs = require('node:fs');
const net = require('node:net');
const { once, EventEmitter } = require('node:events');
const assert = require('node:assert/strict');
const { DiscordRpc } = require('../theia-extensions/discord/lib/electron-main/rpc.js');
const { defaults, project, languages, applicationId, languageAsset, art } =
    require('../theia-extensions/discord/lib/common/activity.js');
const testMode = process.argv[2];
if (!['--brief-live', '--reconnect-live', '--short-labels-live', '--full-live', '--line-live'].includes(testMode)) {
    throw Error('This test can publish synthetic activity. Explicit account-holder permission is required.');
}
const cursor = testMode === '--line-live';
const full = testMode === '--full-live';
const reconnect = testMode === '--reconnect-live';
const shortLabels = testMode === '--short-labels-live';
const registry = require('../artifacts/discord-registry.json');
assert.equal(registry.applicationId, applicationId);
assert.ok(Date.now() - Date.parse(registry.checkedAt) < 3600000, 'Refresh tests/discord-assets.mjs first');
const registered = new Map(registry.rows.map(row => [row.key, row]));
const results = [];
const ack = new EventEmitter();
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const started = Math.floor(Date.now() / 1000);
const fixtures = [];
function add(key, fields, context) {
    const value = project({ ...defaults, enabled: true, ...fields }, { project: 'Demo', started, ...context });
    assert.equal(value.assets.small_image, art.app);
    assert.equal(value.assets.large_image.split('/').pop().replace(/\.png$/, ''), key ?? art.file);
    fixtures.push({ key, value });
}
if (cursor) {
    const editor = { project: 'Chefo', file: 'index.ts', language: 'typescript', mode: 'Editing', line: 42 };
    for (const [showFile, showLine] of [[true, true], [false, true], [true, false], [false, false]]) {
        add(languageAsset('typescript'), { showProject: true, showEditing: true, showElapsed: true, showLanguage: true, showFile, showLine }, editor);
    }
} else if (shortLabels) {
    for (const language of ['c', 'r']) {
        add(languageAsset(language), { showEditing: true, showLanguage: true, showElapsed: true }, { language, mode: 'Editing' });
    }
} else if (reconnect) {
    add(art.file, { showFile: true }, { file: 'demo.js' });
    add(art.workspace, { showProject: true }, { project: 'Example' });
} else {
    for (const mode of ['Editing', 'Debugging', 'Idle']) {
        add(art[mode], { ['show' + mode]: true }, { mode });
    }
    add(art.workspace, { showProject: true }, {});
}
if (full) {
    add(art.file, { showFile: true }, { file: 'demo.unknown' });
    add(undefined, {}, { file: 'private.js', language: 'javascript', mode: 'Debugging' });
    add(undefined, { showElapsed: true }, {});
    add(undefined, { customText: 'Demo session' }, {});
    add(languageAsset('javascript'), { showLanguage: true }, { language: 'javascript' });
    for (const id of Object.keys(languages)) {
        add(languageAsset(id), { showEditing: true, showLanguage: true, showElapsed: true }, {
            language: id === 'code' ? 'unlisted' : id, mode: 'Editing'
        });
    }
    for (const [file, language, name] of [['demo.js', 'javascript', 'Demo'], ['demo.py', 'python', 'Example']]) {
        add(languageAsset(language), { showProject: true, showFile: true, showLanguage: true, showEditing: true },
            { file, language, project: name, mode: 'Editing' });
    }
    const fields = { showProject: true, showFile: true, showLanguage: true, showDebugging: true, showViews: true, showEditing: true };
    const editor = { file: 'demo.js', language: 'javascript' };
    add(languageAsset('javascript'), fields, { ...editor, mode: 'Debugging' });
    for (const view of ['chat-view', 'terminal', 'settings', 'theia-files']) {
        add(art.workspace, fields, { ...editor, view });
    }
    add(languageAsset('javascript'), fields, { ...editor, mode: 'Editing', project: undefined });
}
let current;
const socketFor = index => {
    if (reconnect && index !== 0) { throw Error('Test stays on the same desktop client'); }
    const socket = net.createConnection('\\\\.\\pipe\\discord-ipc-' + index);
    current = socket;
    let buf = Buffer.alloc(0);
    socket.on('data', part => {
        buf = Buffer.concat([buf, part]);
        while (buf.length >= 8) {
            const n = buf.readUInt32LE(4);
            if (n > 1024 * 1024) { socket.destroy(); return; }
            if (buf.length < n + 8) { return; }
            const body = buf.subarray(8, n + 8);
            buf = buf.subarray(n + 8);
            try {
                const parsed = JSON.parse(body);
                if (parsed.cmd === 'SET_ACTIVITY') { ack.emit('response', parsed); }
            } catch { socket.destroy(); }
        }
    });
    return socket;
};
const rpc = new DiscordRpc(() => {}, socketFor);
const response = () => once(ack, 'response', { signal: AbortSignal.timeout(8500) }).then(([msg]) => msg);
function inspectAsset(key, value) {
    if (!key) { return value ? 'unexpected' : 'omitted'; }
    const row = registered.get(key);
    if (key.startsWith('lang_') && value?.startsWith('mp:external/') && value.endsWith('/' + key + '.png')) {
        return 'external confirmed';
    }
    if (row.assets.some(asset => asset.id === value)) {
        return row.verdict === 'matched' ? 'id confirmed' : 'old id confirmed';
    }
    if (row.verdict !== 'matched') { return row.verdict; }
    return value === key ? 'key echoed' : 'unconfirmed';
}

(async () => {
    let cleared = false;
    try {
        for (const [i, { key, value }] of fixtures.entries()) {
            if (i > 0) { await delay(full || cursor ? 4200 : 650); }
            const waiting = response();
            rpc.update(value, true);
            const msg = await waiting;
            const data = msg.data ?? {};
            const row = {
                key, accepted: msg.evt !== 'ERROR', nameEcho: data.name === 'Visual Studio Code', detailsEcho: value.details === data.details,
                timerEcho: value.timestamps ? [started, started * 1000].includes(data.timestamps?.start) : !data.timestamps?.start,
                tooltipsEcho: data.assets?.large_text === value.assets.large_text && data.assets?.small_text === 'Chefo',
                fields: { details: value.details, state: value.state, timer: Boolean(value.timestamps) },
                stateEcho: (data.state ?? '') === (value.state ?? ''),
                large: inspectAsset(key ?? art.file, data.assets?.large_image),
                small: inspectAsset(art.app, data.assets?.small_image),
                image: data.assets?.large_image?.startsWith('mp:external/') && data.assets.large_image.endsWith('/' + key + '.png')
                    ? data.assets.large_image.slice(3) : undefined
            };
            results.push(row);
            console.log(row.key, row.accepted ? 'accepted' : 'rejected', row.large, row.small, row.detailsEcho, row.stateEcho);
            if (!row.accepted && !full) { throw Error('Discord rejected ' + key); }
            if (reconnect && i === 0) {
                const dropped = current;
                const received = response();
                dropped.destroy();
                const resumed = await received;
                assert.notEqual(dropped, current);
                assert.equal(resumed.data?.state, value.state);
                row.reconnected = inspectAsset(key, resumed.data?.assets?.large_image) === 'id confirmed';
                assert.equal(row.reconnected, true);
                console.log('Activity restored after closing only the test pipe');
            }
        }
    } finally {
        const waiting = response();
        rpc.stop();
        try { cleared = (await waiting).evt !== 'ERROR'; }
        finally {
            console.log('Clear acknowledged', cleared);
            fs.writeFileSync('artifacts/layout-client-' + (cursor ? 'line' : full ? 'full' : reconnect ? 'reconnect' : shortLabels ? 'short' : 'brief') + '.json',
                JSON.stringify({ applicationId, results, cleared }, null, 2));
        }
    }
    assert.equal(cleared, true);
    if (results.some(x => !x.nameEcho || !x.tooltipsEcho || x.small !== 'id confirmed' || !['id confirmed','external confirmed'].includes(x.large) ||
        !x.accepted || !x.detailsEcho || !x.stateEcho || !x.timerEcho)) { process.exitCode = 1; }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
