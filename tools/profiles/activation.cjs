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
    return upstream.activate(scoped);
}
async function stop() {
    const instance = upstream;
    upstream = undefined;
    const pending = owned;
    owned = [];
    try { await instance?.deactivate?.(); }
    finally { for (const disposable of pending.reverse()) { disposable?.dispose?.(); } }
}
exports.activate = async context => {
    if (options.feature === 'wakatime') {
        let changes = Promise.resolve();
        context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration('chefo.features.wakatime')) {
                changes = changes.then(() => allowed() ? start(context) : stop()).catch(err => {
                    vscode.window.showErrorMessage('Could not change WakaTime status. Check the extension output.');
                });
            }
        }));
    }
    return start(context);
};
exports.deactivate = stop;
