// SPDX-License-Identifier: MIT
// Chefo activation adapter. Keep the original extension entry point and notices.
const vscode = require('vscode');
const options = require('./package.json').chefo;
let upstream;
let owned = [];
function allowed() {
    const cfg = vscode.workspace.getConfiguration('chefo.features');
    // A project may never opt a user into an external integration.
    return (cfg.inspect(options.feature)?.globalValue ?? options.enabled) === true;
}
async function start(context) {
    if (!allowed() || upstream) { return; }
    upstream = require(options.main);
    const scoped = Object.create(context,{subscriptions:{ value:owned }});
    // Keep Chefo's welcome page in front. The upstream What's New command remains available.
    if (options.feature === 'projects') {
        const state = context.globalState;
        Object.defineProperty(scoped, 'globalState', {value: {
            get: (key, fallback) => key === 'project-manager.version' ? require('./package.json').version : state.get(key, fallback),
            keys: () => state.keys(),
            setKeysForSync: keys => state.setKeysForSync(keys),
            update: (key, value) => state.update(key, value)
        }});
    }
    try { return await upstream.activate(scoped); }
    catch (error) {
        // A partially activated extension may already own event handlers.
        await stop().catch(() => {});
        throw error;
    }
}
async function stop() {
    const instance = upstream;
    upstream = undefined;
    const pending = owned;
    owned = [];
    try { await instance?.deactivate?.(); }
    finally {
        for (const disposable of pending.reverse()) {
            try { disposable?.dispose?.(); }
            catch { console.warn('An extension subscription failed to close.'); }
        }
    }
}
let changes = Promise.resolve();
let shuttingDown = false;
exports.activate = async context => {
    shuttingDown = false;
    if (options.feature === 'wakatime') {
        changes = start(context);
        context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration('chefo.features.wakatime')) {
                changes = changes.catch(() => {}).then(() => !shuttingDown && allowed() ? start(context) : stop()).catch(err => {
                    vscode.window.showErrorMessage('Could not change WakaTime status. Check the extension output.');
                });
            }
        }));
        return changes;
    }
    return start(context);
};
exports.deactivate = async () => {
    shuttingDown = true;
    await changes.catch(() => {});
    await stop();
};
