// SPDX-License-Identifier: MIT
// Activated only for the document types this adapter serves.
const vscode = require('vscode');
const fs = require('node:fs/promises');
const path = require('node:path');
const { workspace, languages, Range, Diagnostic, DiagnosticSeverity, TextEdit } = vscode;
const settings = doc => workspace.getConfiguration('chefo.languages', doc?.uri);
const js = ['javascript', 'javascriptreact'];
const fullRange = (doc, text) => new Range(doc.positionAt(0), doc.positionAt(text.length));

async function ownsLintConfig(file) {
    // A parent config or local installation delegates to the upstream ESLint extension.
    for (let dir = path.dirname(file); ; dir = path.dirname(dir)) {
        let names;
        try { names = await fs.readdir(dir); } catch { return true; }
        if (names.some(name => /^(?:\.eslint(?:rc(?:\..*)?|ignore)|eslint\.config\.[cm]?[jt]s)$/i.test(name))) {
            return true;
        }
        if (names.includes('package.json')) {
            try {
                const pkg = JSON.parse(await fs.readFile(path.join(dir, 'package.json'), 'utf8'));
                if (pkg.eslintConfig || pkg.devDependencies?.eslint || pkg.dependencies?.eslint) { return true; }
            } catch { return true; }
        }
        if (names.includes('node_modules')) {
            try { await fs.access(path.join(dir, 'node_modules/eslint')); return true; } catch { /* no local ESLint */ }
        }
        if (dir === path.dirname(dir)) { return false; }
    }
}

function lint(text, doc) {
    const { Linter } = require('eslint');
    const globals = require('globals');
    const rules = require('@eslint/js').configs.recommended.rules;
    const messages = new Linter().verify(text, {
        languageOptions: {
            sourceType: /\.cjs$/i.test(doc.fileName) ? 'commonjs' : 'module',
            globals: { ...globals.browser, ...globals.node },
            parserOptions: { ecmaFeatures: { jsx: doc.languageId === 'javascriptreact' } }
        },
        rules: { ...rules, 'no-var': 'warn', 'prefer-const': 'warn' }
    });
    const pos = (line, column) => new vscode.Position(Math.max(0, line - 1), Math.max(0, column - 1));
    return messages.map(m => {
        const range = new Range(pos(m.line, m.column), pos(m.endLine || m.line, m.endColumn || m.column + 1));
        const d = new Diagnostic(range, m.message, m.severity === 2 ? DiagnosticSeverity.Error : DiagnosticSeverity.Warning);
        d.code = m.ruleId || 'syntax';
        d.source = 'ESLint (Chefo)';
        const result = { diagnostic: d };
        if (m.fix) {
            const edit = new vscode.WorkspaceEdit();
            edit.replace(doc.uri, new Range(...m.fix.range.map(n => doc.positionAt(n))), m.fix.text);
            const action = new vscode.CodeAction('Fix ' + d.code + ' with ESLint', vscode.CodeActionKind.QuickFix);
            action.diagnostics = [d];
            action.edit = edit;
            action.isPreferred = true;
            result.action = action;
        }
        return result;
    });
}

function observe(context) {
    const diagnostics = languages.createDiagnosticCollection('chefo-languages');
    const jobs = new Map();
    const fixes = new Map();
    function forget(doc) {
        const key = doc.uri.toString();
        clearTimeout(jobs.get(key));
        jobs.delete(key);
        fixes.delete(key);
        diagnostics.delete(doc.uri);
    }
    function update(doc) {
        const key = doc.uri.toString();
        if (jobs.has(key) || fixes.has(key)) { forget(doc); }
        if (!['file', 'untitled'].includes(doc.uri.scheme) ||
            ![...js, 'graphql', 'php'].includes(doc.languageId) || doc.lineCount > 8000 ||
            /[\\/](?:node_modules|vendor)[\\/]|\.min\.js$/i.test(doc.fileName)) { return; }
        const task = setTimeout(async () => {
            try {
                const rows = [];
                const cfg = settings(doc);
                if (doc.isClosed || doc.getText().length > 350000) { return; }
                if (js.includes(doc.languageId) && cfg.get('javascriptLint') &&
                    workspace.getConfiguration('eslint', doc.uri).get('enable', true) &&
                    (doc.isUntitled || !await ownsLintConfig(doc.fileName))) {
                    if (jobs.get(key) !== task) { return; }
                    rows.push(...lint(doc.getText(), doc));
                } else if (doc.languageId === 'php' && cfg.get('phpSyntax')) {
                    const Parser = require('php-parser');
                    const parser = new Parser({ parser: { suppressErrors: true }, ast: { withPositions: true } });
                    for (const item of parser.parseCode(doc.getText()).errors.slice(0, 40)) {
                        const range = new Range(doc.positionAt(item.loc.start.offset), doc.positionAt(item.loc.end.offset));
                        const diagnostic = new Diagnostic(range, item.message, DiagnosticSeverity.Error);
                        diagnostic.source = 'PHP Parser';
                        rows.push({ diagnostic });
                    }
                } else if (doc.languageId === 'graphql' && cfg.get('graphqlSyntax')) {
                    const { parse } = require('graphql');
                    try { parse(doc.getText()); } catch (e) {
                        const at = e.positions?.[0] || 0;
                        const diagnostic = new Diagnostic(new Range(doc.positionAt(at), doc.positionAt(at + 1)), e.message);
                        diagnostic.source = 'GraphQL';
                        rows.push({ diagnostic });
                    }
                }
                if (jobs.get(key) !== task || doc.isClosed) { return; }
                fixes.set(key, rows.filter(row => row.action));
                diagnostics.set(doc.uri, rows.map(row => row.diagnostic));
            } catch (e) { console.warn('Language analysis failed', e.message); }
        }, 300);
        jobs.set(key, task);
    }
    const refresh = () => workspace.textDocuments.forEach(update);
    const watcher = workspace.createFileSystemWatcher('**/{.eslint*,eslint.config.*,package.json}');
    context.subscriptions.push(diagnostics, watcher, watcher.onDidCreate(refresh), watcher.onDidChange(refresh),
        watcher.onDidDelete(refresh), workspace.onDidOpenTextDocument(update),
        workspace.onDidCloseTextDocument(forget), workspace.onDidChangeTextDocument(e => update(e.document)),
        workspace.onDidChangeConfiguration(e => {
            if (e.affectsConfiguration('chefo.languages') || e.affectsConfiguration('eslint')) { refresh(); }
        }), { dispose: () => { jobs.forEach(clearTimeout); jobs.clear(); fixes.clear(); } },
        languages.registerCodeActionsProvider(js, {
            provideCodeActions(doc, range, ctx) {
                if (ctx.only && !ctx.only.contains(vscode.CodeActionKind.QuickFix)) { return []; }
                return (fixes.get(doc.uri.toString()) || []).filter(row => range.intersection(row.diagnostic.range)).map(row => row.action);
            }
        }, { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] }));
    refresh();
}

function formatters(context) {
    for (const language of ['sql', 'jade', 'php']) {
        const sql = language === 'sql';
        const parser = language === 'jade' ? 'pug' : language;
        context.subscriptions.push(languages.registerDocumentFormattingEditProvider(language, {
            async provideDocumentFormattingEdits(doc, options, token) {
                const cfg = settings(doc);
                if (!cfg.get(parser + 'Format')) { return []; }
                const text = doc.getText();
                const version = doc.version;
                let output;
                try {
                    if (sql) {
                        output = require('sql-formatter').format(text, {
                            language: cfg.get('sqlDialect'), tabWidth: options.tabSize, useTabs: !options.insertSpaces
                        });
                        if (text.endsWith('\n')) { output += '\n'; }
                    } else {
                        const prettier = require('prettier');
                        const config = workspace.isTrusted && !doc.isUntitled
                            ? await prettier.resolveConfig(doc.fileName, { editorconfig: true, useCache: false }) : null;
                        if (!doc.isUntitled && (await prettier.getFileInfo(doc.fileName, {
                            ignorePath: ['.prettierignore', '.gitignore'].map(f => path.join(
                                workspace.getWorkspaceFolder(doc.uri)?.uri.fsPath || path.dirname(doc.fileName), f))
                        })).ignored) { return []; }
                        output = await prettier.format(text, { tabWidth: options.tabSize, useTabs: !options.insertSpaces,
                            ...config, parser, plugins: [await import('@prettier/plugin-' + parser)] });
                    }
                } catch (e) { console.warn('Formatting skipped', e.message); return []; }
                if (token.isCancellationRequested || doc.version !== version || output === text) { return []; }
                return [TextEdit.replace(fullRange(doc, text), output)];
            }
        }));
    }
}

function docker(context) {
    let client;
    let changes = Promise.resolve();
    const reconcile = () => {
        changes = changes.then(async () => {
            const doc = workspace.textDocuments.find(d => d.languageId === 'dockerfile');
            if (doc && settings(doc).get('dockerfile')) {
                if (client) { return; }
                const { LanguageClient, TransportKind } = require('vscode-languageclient/node');
                const instance = new LanguageClient('chefoDocker', 'Dockerfile',
                    { module: require.resolve('dockerfile-language-server-nodejs/lib/server'), transport: TransportKind.ipc },
                    { documentSelector: [{ language: 'dockerfile', scheme: 'file' }], synchronize: { configurationSection: 'docker' } });
                await instance.start();
                client = instance;
            } else if (client) {
                await client.stop();
                client = undefined;
            }
        }).catch(e => console.warn('Dockerfile server', e.message));
    };
    context.subscriptions.push(workspace.onDidOpenTextDocument(d => { if (d.languageId === 'dockerfile') { reconcile(); } }),
        workspace.onDidChangeConfiguration(e => { if (e.affectsConfiguration('chefo.languages.dockerfile')) { reconcile(); } }));
    exports.deactivate = () => changes.then(() => client?.stop());
    reconcile();
}

exports.activate = context => {
    observe(context);
    formatters(context);
    docker(context);
};
exports.ownsLintConfig = ownsLintConfig;
