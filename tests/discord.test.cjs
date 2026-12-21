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

test('Chefo uses only its dedicated Discord application and literal manifest keys', () => {
    assert.equal(applicationId, '1584537446610378876');
    const names = new Set(manifest.map(row => row.key));
    for (const language of Object.keys(languages)) {
        const activity = preview(all, { language });
        assert.equal(activity.assets.small_image, 'chefo_app');
        assert.equal(activity.assets.small_text, 'Chefo');
        const key = activity.assets.large_image.split('/').pop().replace(/\.png$/, '');
        assert.equal(key, languageAsset(language));
        assert.ok(names.has(key));
        assert.equal(activity.assets.large_text, 'Editing');
        assert.equal(activity.details, 'Editing demo.js');
        assert.equal(activity.state, 'In Demo');
        assert.ok(activity.assets.large_text.length >= 2);
        assert.equal(preview({ showLanguage: true }, { language }).details, 'In Chefo');
        const row = manifest.find(x => x.key === key);
        assert.ok(row.credit?.license && row.credit.source.startsWith('https://'));
        assert.equal(activity.name, 'Visual Studio Code');
    }
    assert.equal(preview({ showProject: true }).assets.large_image, 'workspace');
    assert.equal(preview({ showFile: true }).assets.large_image, 'file');
    for (const mode of ['Editing', 'Debugging', 'Idle']) {
        assert.equal(preview({ ['show' + mode]: true }, { mode }).assets.large_image, mode.toLowerCase());
    }
});

test('consent and every shared detail default to off, invalid values fail closed', () => {
    assert.deepEqual(readSettings(() => undefined), defaults);
    assert.equal(readSettings(() => 'true').enabled, false);
    assert.equal(readSettings(name => name === prefix + 'enabled' ? true : undefined).enabled, true);
    for (const n of [NaN, 0, -3, 0.5, '5', 121]) { assert.equal(readSettings(() => n).idleMinutes, 5); }
    assert.doesNotMatch(JSON.stringify(preview({ enabled: true })), /Demo|demo|javascript|Editing|12345|timestamps/i);
});

test('all combinations of the nine switches are independent, including metadata and images', () => {
    for (let bits = 0; bits < 2 ** Object.keys(all).length; bits++) {
        const flags = Object.fromEntries(Object.keys(all).map((k, i) => [k, Boolean(bits & (1 << i))]));
        const view = JSON.stringify(preview(flags, { view: 'chat-view-widget', mode: undefined, line: 42 }));
        assert.equal(view.includes('Using AI Chat'), flags.showViews);
        assert.doesNotMatch(view, /demo\.js|javascript|Line 42/i);
        for (const mode of ['Editing', 'Debugging', 'Idle']) {
            const activity = preview(flags, { mode, line: 42 });
            assert.equal(activity.details.includes('Line 42'), flags.showLine);
            const wire = JSON.stringify(activity);
            assert.doesNotMatch(wire, /private|secret/);
            assert.equal(wire.includes('Demo'), flags.showProject);
            assert.equal(wire.includes('demo.js'), flags.showFile);
            assert.equal(wire.includes('JavaScript'), false);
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
        assert.match(preview(all, { language }).assets.large_image, /lang_code(\.png)?$/);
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
            const image = preview(all, { language: asset.languageId }).assets.large_image;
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

test('file, workspace and view changes follow the two-line format and never leak inactive files', () => {
    const cases = [
        [{}, 'Editing demo.js', 'In Demo'],
        [{ mode: 'Debugging', file: 'test.py', project: 'Other' }, 'Debugging test.py', 'In Other'],
        [{ mode: undefined, view: 'chat-input-widget' }, 'Using AI Chat', 'In Demo'],
        [{ mode: undefined, view: 'terminal-5' }, 'Using Terminal', 'In Demo'],
        [{ mode: undefined, view: 'settings_widget' }, 'Viewing Settings', 'In Demo'],
        [{ mode: undefined, view: 'untrusted private title' }, 'Browsing Chefo', 'In Demo']
    ];
    for (const [context, line1, line2] of cases) {
        const result = preview({ ...all, showViews: true }, context);
        assert.equal(result.details, line1);
        assert.equal(result.state, line2);
        if (context.view) { assert.doesNotMatch(JSON.stringify(result), /demo\.js|javascript|private/i); }
    }
    const hidden = preview({ showFile: true, showEditing: true });
    assert.equal(hidden.details, 'Editing demo.js');
    assert.equal(hidden.state, 'In Chefo');
    assert.equal(preview({ showEditing: true }).details, 'Editing');
    assert.equal(preview({ showFile: true }).details, 'demo.js');
    assert.equal(preview({}, { mode: undefined, view: 'chat-view-widget' }).details, 'In Chefo');
});

test('cursor numbering is independent of the file, mode and language', () => {
    const editor = { file: 'index.ts', language: 'typescript', project: 'Chefo', line: 42 };
    const current = preview(all, editor);
    assert.equal(current.details, 'Editing index.ts - Line 42');
    assert.equal(current.state, 'In Chefo');
    assert.equal(preview({ showLine: true }, editor).details, 'Line 42');
    assert.equal(preview({ showFile: true, showLine: true }, editor).details, 'index.ts - Line 42');
    assert.equal(preview({ ...all, showLine: false }, editor).details, 'Editing index.ts');
    assert.equal(preview(all, { ...editor, mode: 'Debugging' }).details, 'Debugging index.ts - Line 42');
    for (const line of [0, -1, 1.5, Infinity, NaN, '42', undefined]) {
        assert.equal(preview(all, { ...editor, line }).details, 'Editing index.ts');
    }
    assert.equal(preview(all, { ...editor, line: 57 }).timestamps.start, current.timestamps.start);
});

test('tab and cursor bursts send only the latest activity and a clear cancels pending positions', t => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 100000 });
    const { navigationInterval } = require('../theia-extensions/discord/lib/electron-main/rpc.js');
    const pipe = new Pipe();
    const rpc = new DiscordRpc(() => {}, () => pipe);
    const writes = () => pipe.messages.filter(x => x.cmd === 'SET_ACTIVITY');
    rpc.update(preview(all, { line: 1 }));
    pipe.ready();
    for (let line = 2; line < 1002; line++) {
        rpc.update(preview(all, { line, file: line % 2 ? 'stale.js' : 'other.js' }));
    }
    rpc.update(preview(all, { file: 'index.ts', language: 'typescript', line: 42 }));
    t.mock.timers.tick(navigationInterval - 1);
    assert.equal(writes().length, 1);
    t.mock.timers.tick(1);
    const latest = writes().at(-1).args.activity;
    assert.equal(writes().length, 2);
    assert.equal(latest.details, 'Editing index.ts - Line 42');
    assert.match(latest.assets.large_image, /lang_typescript\.png$/);
    assert.equal(latest.timestamps.start, sample.started);
    rpc.update(preview(all, { line: 88 }));
    rpc.update(preview({ showFile: true }), true);
    t.mock.timers.tick(navigationInterval - 1);
    assert.equal(writes().length, 3);
    assert.equal(writes().at(-1).args.activity.details, 'demo.js');
    rpc.update(preview(all, { line: 109 }));
    rpc.stop();
    t.mock.timers.tick(10000);
    assert.equal(writes().length, 4);
    assert.equal(writes().at(-1).args.activity, null);
});
