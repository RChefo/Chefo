// SPDX-License-Identifier: MIT
export const path = '/services/chefo-discord';
export const applicationId = '1584537446610378876';
export const title = 'Visual Studio Code';
// Immutable, public images. Never include file, folder or extension-provided text in a URL.
const source = 'https://raw.githubusercontent.com/RChefo/Chefo/f515e00051dcfcd788e290a87d5c3610218306d8/discord-assets/';
export const languageImage = (id: string) => source + languageAsset(languageKey(id)) + '.png';
export const art = {
    app: 'chefo_app', mascot: 'chefo_ember', file: 'file', workspace: 'workspace',
    Editing: 'editing', Debugging: 'debugging', Idle: 'idle', cover: 'invite_cover'
};
export const languageAsset = (key: string) => 'lang_' + key.replace(/-/g, '_');

export const prefix = 'discordRichPresence.';
export const defaults = {
    enabled: false, showProject: false, showFile: false, showLine: false, showLanguage: false,
    showElapsed: false, showEditing: false, showDebugging: false, showIdle: false,
    showViews: false, hideWhenIdle: false, idleMinutes: 5, customText: ''
};
export type Settings = typeof defaults;
export type Status = 'Off' | 'Waiting for Discord' | 'Connected' | 'Sharing' | 'Paused' | 'Rejected by Discord';
export type Mode = 'Editing' | 'Debugging' | 'Idle';
// Fixed labels only. Widget titles can contain filenames, chat text, commands or search queries.
export function viewLabel(id: string): string {
    if (/^(?:ai-)?chat(?:-|$)/i.test(id)) { return 'Using AI Chat'; }
    if (/^(?:theia-)?terminal/i.test(id)) { return 'Using Terminal'; }
    if (/^settings|^preferences|^keybindings/i.test(id)) { return 'Viewing Settings'; }
    if (/^(?:theia-)?(?:files|explorer|navigator)/i.test(id)) { return 'Browsing Files'; }
    if (/^scm|^git-/i.test(id)) { return 'Reviewing Changes'; }
    if (/^search/i.test(id)) { return 'Searching'; }
    if (/^vsx|^extensions/i.test(id)) { return 'Browsing Extensions'; }
    if (/^getting.started/i.test(id)) { return 'Viewing Welcome'; }
    return 'Browsing Chefo';
}
export interface Context {
    file?: string;
    line?: number; // One-based primary cursor position, never a range or column.
    project?: string;
    language?: string;
    mode?: Mode;
    view?: string;
    started: number;
}
export interface Presence {
    name: string;
    details: string;
    state?: string;
    timestamps?: { start: number };
    assets: { large_image: string; large_text: string; small_image?: string; small_text?: string };
}
export interface Client { notifyStatus(value: Status): void }
export interface Server {
    notifyUpdate(activity: Presence | null, foreground: boolean, immediate: boolean): void;
    notifyDisable(): void;
}
export const Server = Symbol('DiscordPresenceServer');

// Use only the keys in discord-assets/manifest.json. No dynamic filenames or URLs.
export const languages: Record<string, string> = {
    javascript: 'JavaScript', typescript: 'TypeScript',
    python: 'Python', rust: 'Rust',
    java: 'Java', kotlin: 'Kotlin',
    go: 'Go', ruby: 'Ruby',
    c: 'C', cpp: 'C++', csharp: 'C#',
    php: 'PHP', swift: 'Swift', dart: 'Dart',
    lua: 'Lua', scala: 'Scala', r: 'R',
    html: 'HTML', css: 'CSS', scss: 'SCSS',
    json: 'JSON', markdown: 'Markdown',
    shellscript: 'Shell', powershell: 'PowerShell',
    sql: 'SQL', yaml: 'YAML', xml: 'XML',
    vue: 'Vue', svelte: 'Svelte', dockerfile: 'Dockerfile',
    javascriptreact: 'React JSX', typescriptreact: 'React TSX',
    bat: 'Batch', bibtex: 'BibTeX', chatagent: 'Chat agent',
    clojure: 'Clojure', coffeescript: 'CoffeeScript',
    cpp_embedded_latex: 'C++ with LaTeX', 'cuda-cpp': 'CUDA C++',
    diff: 'Diff', dockercompose: 'Docker Compose',
    dotenv: 'Environment', fsharp: 'F#',
    'git-commit': 'Git commit', 'git-rebase': 'Git rebase',
    gradle: 'Gradle', 'gradle-build': 'Gradle build',
    'gradle-kotlin-dsl': 'Gradle Kotlin', groovy: 'Groovy',
    handlebars: 'Handlebars', hlsl: 'HLSL',
    ignore: 'Ignore', ini: 'INI', instructions: 'Instructions',
    jade: 'Pug', 'java-properties': 'Java properties',
    jsonc: 'JSON with comments', jsonl: 'JSON Lines',
    'jsx-tags': 'JSX tags', julia: 'Julia', juliamarkdown: 'Julia Markdown',
    latex: 'LaTeX', less: 'Less', log: 'Log',
    makefile: 'Makefile', 'markdown-math': 'Markdown math',
    markdown_latex_combined: 'Markdown with LaTeX', 'objective-c': 'Objective-C',
    'objective-cpp': 'Objective-C++', perl: 'Perl',
    prompt: 'Prompt', properties: 'Properties',
    raku: 'Raku', razor: 'Razor',
    restructuredtext: 'reStructuredText', 'search-result': 'Search results',
    shaderlab: 'ShaderLab', snippets: 'Snippets',
    tex: 'TeX', vb: 'Visual Basic', wat: 'WebAssembly',
    xsl: 'XSL',
    plaintext: 'Plain text', code: 'Code'
};
const aliases: Record<string, string> = {
    'go.mod': 'go', 'go.sum': 'go', 'go.work': 'go', 'go.asm': 'go', gotmpl: 'go',
    'svelte-start-tag': 'svelte', ra_syntax_tree: 'rust', svg: 'xml', dtd: 'xml', rnc: 'xml'
};
export function languageKey(id: string): string {
    const key = id.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(aliases, key)) { return aliases[key]; }
    return Object.prototype.hasOwnProperty.call(languages, key) ? key : 'code';
}

export function readSettings(read: (name: string) => unknown): Settings {
    const settings = { ...defaults };
    for (const key of Object.keys(settings) as (keyof Settings)[]) {
        const value = read(prefix + key);
        if (key === 'idleMinutes') {
            if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 120) {
                settings[key] = value;
            }
        } else if (key === 'customText') {
            settings[key] = typeof value === 'string' ? clean(value, 48) : '';
        } else {
            settings[key] = value === true;
        }
    }
    return settings;
}

function clean(text: string, max: number): string {
    return Array.from(text.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, '').trim()).slice(0, max).join('');
}

function basename(text?: string): string {
    return clean(text?.split(/[\\/]/).pop() ?? '', 48);
}

// The preview and transport share the same projection. No source text or URI is accepted.
export function project(settings: Settings, context: Context): Presence | null {
    if (context.mode === 'Idle' && settings.hideWhenIdle) { return null; }
    const activity = context.mode && settings[`show${context.mode}` as 'showEditing' | 'showDebugging' | 'showIdle'] ? context.mode : '';
    const file = settings.showFile && !context.view && basename(context.file);
    const folder = settings.showProject && basename(context.project);
    const key = settings.showLanguage && !context.view && context.language ? languageKey(context.language) : undefined;
    const large = key ? languageImage(key) : activity ? art[activity] : folder && !file ? art.workspace : art.file;
    const view = !context.mode && settings.showViews && context.view ? viewLabel(context.view) : '';
    const action = [activity || view, file].filter(Boolean).join(' ');
    const position = settings.showLine && !context.view && context.line && Number.isSafeInteger(context.line) && context.line > 0
        ? 'Line ' + context.line : '';
    const summary = [action, position].filter(Boolean).join(' - ');
    const line = [summary, settings.customText].filter(Boolean).join(' · ');
    const details = line ? (line.length === 1 ? '· ' + line : line) : folder ? 'Chefo' : 'In Chefo';
    return {
        name: title,
        details,
        ...(line || folder ? { state: 'In ' + (folder || 'Chefo') } : {}),
        ...(settings.showElapsed ? { timestamps: { start: context.started } } : {}),
        assets: {
            large_image: large, large_text: activity || view || 'Chefo',
            small_image: art.app, small_text: 'Chefo'
        }
    };
}
