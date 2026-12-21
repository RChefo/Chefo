// SPDX-License-Identifier: MIT
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter, once } = require('node:events');
const fs = require('node:fs');
const { defaults, prefix, project, languages, languageAsset, art, readSettings, applicationId } =
    require('../theia-extensions/discord/lib/common/activity.js');
const { DiscordRpc, frame } = require('../theia-extensions/discord/lib/electron-main/rpc.js');

const sample = { project: 'C:\\private\\Demo', file: '/secret/demo.js', language: 'javascript', started: 12345, mode: 'Editing' };
const all = Object.fromEntries(Object.keys(defaults).filter(k => k.startsWith('show')).map(k => [k, true]));
const preview = (values, context = {}) => project({ ...defaults, ...values }, { ...sample, ...context });
const manifest = require('../discord-assets/manifest.json');

test('consent and every shared detail default to off, invalid values fail closed', () => {
    assert.deepEqual(readSettings(() => undefined), defaults);
    assert.equal(readSettings(() => 'true').enabled, false);
    assert.equal(readSettings(name => name === prefix + 'enabled' ? true : undefined).enabled, true);
    for (const n of [NaN, 0, -3, 0.5, '5', 121]) { assert.equal(readSettings(() => n).idleMinutes, 5); }
    assert.doesNotMatch(JSON.stringify(preview({ enabled: true })), /Demo|demo|javascript|Editing|12345|timestamps/i);
});

test('all combinations of the seven switches are independent, including metadata and images', () => {
    for (let bits = 0; bits < 128; bits++) {
        const flags = Object.fromEntries(Object.keys(all).map((k, i) => [k, Boolean(bits & (1 << i))]));
        for (const mode of ['Editing', 'Debugging', 'Idle']) {
            const activity = preview(flags, { mode });
            const wire = JSON.stringify(activity);
            assert.doesNotMatch(wire, /private|secret/);
            assert.equal(wire.includes('Demo'), flags.showProject);
            assert.equal(wire.includes('demo.js'), flags.showFile);
            assert.equal(wire.includes('JavaScript'), flags.showLanguage);
            assert.equal(wire.includes('lang_javascript'), flags.showLanguage);
            assert.equal(wire.includes(mode), flags['show' + mode]);
            assert.equal(Boolean(activity.timestamps), flags.showElapsed);
            if (flags.showElapsed) { assert.equal(activity.timestamps.start, sample.started); }
        }
    }
    assert.equal(preview({ ...all, hideWhenIdle: true }, { mode: 'Idle' }), null);
    assert.ok(preview({ hideWhenIdle: true }, { mode: 'Debugging' }));
});

test('custom text is bounded, untrusted language ids never enter URLs', () => {
    const prefs = readSettings(name => name.endsWith('customText') ? 'A\r\n\u202e' + 'β'.repeat(88) : undefined);
    assert.equal(prefs.customText, 'A' + 'β'.repeat(47));
    for (const language of ['__proto__', 'constructor', '../x?data=private']) {
        assert.match(preview(all, { language }).assets.small_image, /lang_code(\.png)?$/);
    }
});

test('manifest, badges, dimensions and all bundled language contributions match the integration', () => {
    const names = manifest.map(asset => asset.key);
    assert.deepEqual(names.sort(), [...Object.values(art), ...Object.keys(languages).map(languageAsset)].sort());
    assert.equal(new Set(names).size, names.length);
    assert.deepEqual(fs.readdirSync('discord-assets').filter(x => x.endsWith('.png')).sort(), manifest.map(m => m.filename).sort());
    for (const asset of manifest) {
        assert.match(asset.key, /^[a-z0-9_]{2,32}$/);
        assert.equal(asset.filename, asset.key + '.png');
        const png = fs.readFileSync('discord-assets/' + asset.filename);
        assert.equal(png.toString('ascii', 1, 4), 'PNG');
        assert.equal(png.readUInt32BE(16), 1024);
        assert.equal(png.readUInt32BE(20), asset.key === art.cover ? 576 : 1024);
        assert.ok(asset.usage);
        if (asset.languageId) {
            const image = preview(all, { language: asset.languageId }).assets.small_image;
            assert.equal(image.split('/').pop().replace(/\.png$/, ''), asset.key);
        }
    }
    const ids = new Set();
    for (const dir of fs.readdirSync('plugins')) {
        const file = 'plugins/' + dir + '/extension/package.json';
        if (!fs.existsSync(file)) { continue; }
        for (const { id } of JSON.parse(fs.readFileSync(file, 'utf8')).contributes?.languages ?? []) {
            ids.add(id);
            assert.ok(Object.hasOwn(languages, id), id);
        }
    }
    assert.ok(ids.size >= 78);
});

class Pipe extends EventEmitter {
    messages = [];
    writable = true;
    setTimeout() { return this; }
    write(buf) {
        assert.equal(buf.readUInt32LE(4), buf.length - 8);
        this.messages.push({ op: buf.readUInt32LE(), ...JSON.parse(buf.subarray(8)) });
    }
    end(buf) { this.write(buf); this.destroy(); }
    destroy() { if (this.writable) { this.writable = false; this.emit('close'); } }
    ready() {
        this.emit('connect');
        const payload = frame(1, { evt: 'READY' });
        this.emit('data', payload.subarray(0, 5));
        this.emit('data', Buffer.concat([payload.subarray(5), frame(3, { ping: true })]));
    }
}

test('native transport is dormant, handles split and joined frames, deduplicates, revokes and clears', () => {
    const pipe = new Pipe();
    let opened = 0;
    const rpc = new DiscordRpc(() => {}, () => { opened++; return pipe; });
    assert.equal(opened, 0);
    rpc.update(preview(all));
    pipe.ready();
    const [hello, set, pong] = pipe.messages;
    assert.equal(hello.client_id, applicationId);
    assert.equal(hello.op, 0);
    assert.equal(pong.op, 4);
    assert.equal(set.cmd, 'SET_ACTIVITY');
    assert.deepEqual(set.args.activity, preview(all));
    pipe.emit('data', frame(1, { cmd: set.cmd, nonce: set.nonce }));
    assert.equal(rpc.status, 'Sharing');
    rpc.update(preview(all));
    rpc.update(preview(all, { file: 'pending.ts' }));
    assert.equal(pipe.messages.length, 3);
    rpc.update(preview({}), true);
    assert.doesNotMatch(JSON.stringify(pipe.messages.at(-1)), /Demo|pending|JavaScript/);
    rpc.stop();
    assert.equal(pipe.messages.at(-1).args.activity, null);
    assert.equal(rpc.status, 'Off');
    pipe.emit('data', frame(1, { cmd: 'SET_ACTIVITY', nonce: pipe.messages.at(-1).nonce }));
    assert.equal(pipe.writable, false);
});

test('disconnect and malformed data trigger discovery again, idle pause clears the pipe', { timeout: 2500 }, async () => {
    const events = new EventEmitter();
    const rpc = new DiscordRpc(() => {}, i => {
        const socket = new Pipe();
        queueMicrotask(() => events.emit('pipe', socket, i));
        return socket;
    });
    rpc.update(preview(all));
    const [one] = await once(events, 'pipe');
    one.destroy();
    const [two, index] = await once(events, 'pipe');
    assert.equal(index, 1);
    const oversized = Buffer.alloc(8);
    oversized.writeUInt32LE(1048577, 4);
    two.emit('data', oversized);
    const [three] = await once(events, 'pipe');
    three.ready();
    assert.deepEqual(three.messages[1].args.activity, preview(all));
    rpc.update(null);
    assert.equal(three.messages.at(-1).args.activity, null);
    assert.equal(rpc.status, 'Paused');
    rpc.stop();
});

test('turning off during discovery cancels retries and a late handshake cannot publish', async () => {
    const attempts = [];
    const rpc = new DiscordRpc(() => {}, () => {
        const socket = new Pipe();
        attempts.push(socket);
        return socket;
    });
    rpc.update(preview(all));
    attempts[0].destroy();
    rpc.stop();
    await new Promise(resolve => setTimeout(resolve, 120));
    assert.equal(attempts.length, 1);
    rpc.update(preview(all));
    rpc.stop();
    attempts[1].ready();
    assert.equal(attempts[1].messages.length, 0);
    assert.equal(rpc.status, 'Off');
});

test('an old acknowledgement cannot override a newer privacy change or a rejection', () => {
    const pipe = new Pipe();
    const rpc = new DiscordRpc(() => {}, () => pipe);
    rpc.update(preview(all));
    pipe.ready();
    const first = pipe.messages[1].nonce;
    rpc.update(preview({ showElapsed: true }), true);
    const current = pipe.messages.at(-1).nonce;
    pipe.emit('data', frame(1, { cmd: 'SET_ACTIVITY', nonce: current, evt: 'ERROR' }));
    pipe.emit('data', frame(1, { cmd: 'SET_ACTIVITY', nonce: first }));
    assert.equal(rpc.status, 'Rejected by Discord');
    rpc.stop();
    assert.equal(pipe.messages.at(-1).args.activity, null);
});
