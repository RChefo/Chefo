// SPDX-License-Identifier: MIT
export const path = '/services/chefo-discord';
// Set the public Chefo application ID after importing discord-assets into the portal.
export const chefoApplicationId: string = '';
export const applicationId = chefoApplicationId || '383226320970055681';
export const title = chefoApplicationId ? 'Chefo' : 'Visual Studio Code';
export const art = {
    app: 'chefo_app', mascot: 'chefo_ember', file: 'file', workspace: 'workspace',
    Editing: 'editing', Debugging: 'debugging', Idle: 'idle', cover: 'invite_cover'
};
export const languageAsset = (key: string) => 'lang_' + key.replace(/-/g, '_');
function asset(key: string): string {
    return chefoApplicationId ? key : 'https://raw.githubusercontent.com/RChefo/Chefo/main/discord-assets/' + key + '.png';
}
export const prefix = 'discordRichPresence.';
export const defaults = {
    enabled: false, showProject: false, showFile: false, showLanguage: false,
    showElapsed: false, showEditing: false, showDebugging: false, showIdle: false,
    hideWhenIdle: false, idleMinutes: 5, customText: ''
};
export type Settings = typeof defaults;
export type Status = 'Off' | 'Waiting for Discord' | 'Connected' | 'Sharing' | 'Paused' | 'Rejected by Discord';
export type Mode = 'Editing' | 'Debugging' | 'Idle';
export interface Context {
    file?: string;
    project?: string;
    language?: string;
    mode?: Mode;
    started: number;
}
export interface Presence {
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

// Static keys only. Never derive an image URL from a document URI, path or workspace.
export const languages: Record<string, [string, string, string]> = {
    javascript: ['JavaScript', 'JS', '#f6d567'], typescript: ['TypeScript', 'TS', '#8ccaff'],
    python: ['Python', 'Py', '#ffda7e'], rust: ['Rust', 'Rs', '#ffa783'],
    java: ['Java', 'J', '#ff9c83'], kotlin: ['Kotlin', 'Kt', '#d7b1ff'],
    go: ['Go', 'Go', '#78e4f0'], ruby: ['Ruby', 'Rb', '#ff9292'],
    c: ['C', 'C', '#adc9ff'], cpp: ['C++', 'C++', '#9fd9ff'], csharp: ['C#', 'C#', '#c5acff'],
    php: ['PHP', 'PHP', '#b8bfff'], swift: ['Swift', 'Sw', '#ffaf84'], dart: ['Dart', 'Dt', '#79cdfa'],
    lua: ['Lua', 'Lua', '#a7baff'], scala: ['Scala', 'Sc', '#fa958b'], r: ['R', 'R', '#8dbeff'],
    html: ['HTML', '</>', '#ff9b73'], css: ['CSS', '#', '#99b6ff'], scss: ['SCSS', 'Sc', '#ffb0ce'],
    json: ['JSON', '{}', '#f5ca78'], markdown: ['Markdown', 'M↓', '#e1e3ec'],
    shellscript: ['Shell', '$_', '#a0e3aa'], powershell: ['PowerShell', 'PS', '#9bd6ff'],
    sql: ['SQL', 'SQL', '#92dacf'], yaml: ['YAML', 'Y', '#fbc29d'], xml: ['XML', 'X', '#fca988'],
    vue: ['Vue', 'V', '#9be3b5'], svelte: ['Svelte', 'S', '#ff9b70'], dockerfile: ['Dockerfile', 'D', '#97cdff'],
    javascriptreact: ['React JSX', 'JSX', '#8de1fc'], typescriptreact: ['React TSX', 'TSX', '#8de1fc'],
    bat: ['Batch', 'Bat', '#a3cfef'], bibtex: ['BibTeX', 'Bib', '#d7afff'], chatagent: ['Chat agent', 'AI', '#95e1cd'],
    clojure: ['Clojure', 'Clj', '#a1e5ac'], coffeescript: ['CoffeeScript', 'Cof', '#edbda0'],
    cpp_embedded_latex: ['C++ with LaTeX', 'C+T', '#93cbf2'], 'cuda-cpp': ['CUDA C++', 'Cu', '#bddd87'],
    diff: ['Diff', '±', '#9be3b5'], dockercompose: ['Docker Compose', 'DC', '#82cfff'],
    dotenv: ['Environment', 'Env', '#f6da84'], fsharp: ['F#', 'F#', '#88cbff'],
    'git-commit': ['Git commit', 'Git', '#ffab7c'], 'git-rebase': ['Git rebase', 'Re', '#f49585'],
    gradle: ['Gradle', 'Gr', '#9bdbd2'], 'gradle-build': ['Gradle build', 'GB', '#bde3a0'],
    'gradle-kotlin-dsl': ['Gradle Kotlin', 'GK', '#cea9f9'], groovy: ['Groovy', 'Gy', '#a3cfff'],
    handlebars: ['Handlebars', '{{', '#ffa587'], hlsl: ['HLSL', 'HL', '#e1b4f6'],
    ignore: ['Ignore', 'Ig', '#d6cfc2'], ini: ['INI', 'Ini', '#b6ceef'], instructions: ['Instructions', 'In', '#d6d296'],
    jade: ['Pug', 'Pug', '#ecb597'], 'java-properties': ['Java properties', 'JP', '#ffa789'],
    jsonc: ['JSON with comments', '{/}', '#ffd788'], jsonl: ['JSON Lines', 'JL', '#faca7b'],
    'jsx-tags': ['JSX tags', '<J>', '#90daf6'], julia: ['Julia', 'Jl', '#cdaced'], juliamarkdown: ['Julia Markdown', 'JM', '#b5d2fa'],
    latex: ['LaTeX', 'LaT', '#85d4ce'], less: ['Less', 'Le', '#a9c5ff'], log: ['Log', 'Log', '#c9d6e6'],
    makefile: ['Makefile', 'Mk', '#f4aaad'], 'markdown-math': ['Markdown math', 'M∑', '#c4d6ee'],
    markdown_latex_combined: ['Markdown with LaTeX', 'MT', '#94d6ce'], 'objective-c': ['Objective-C', 'OC', '#98c2fa'],
    'objective-cpp': ['Objective-C++', 'O++', '#b3c6ee'], perl: ['Perl', 'Pl', '#b9caff'],
    prompt: ['Prompt', 'Pr', '#b5e7c3'], properties: ['Properties', '=', '#c2d6fe'],
    raku: ['Raku', 'Rk', '#d0adfc'], razor: ['Razor', 'Rz', '#b5a4f1'],
    restructuredtext: ['reStructuredText', 'rst', '#f3d6a2'], 'search-result': ['Search results', '?', '#b8dff5'],
    shaderlab: ['ShaderLab', 'SL', '#cbadeb'], snippets: ['Snippets', '[ ]', '#ffb88e'],
    tex: ['TeX', 'TeX', '#98d2bc'], vb: ['Visual Basic', 'VB', '#b6a2e6'], wat: ['WebAssembly', 'Wa', '#b6b3ff'],
    xsl: ['XSL', 'Xsl', '#f7b48c'],
    plaintext: ['Plain text', 'Txt', '#c5c9d0'], code: ['Code', '<>', '#ffab7c']
};
export function languageKey(id: string): string {
    const key = id.toLowerCase();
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
    const file = settings.showFile && basename(context.file);
    const folder = settings.showProject && basename(context.project);
    const key = settings.showLanguage && context.language ? languageKey(context.language) : undefined;
    const language = key && languages[key][0];
    const badge = key ? languageAsset(key) : activity ? art[activity] : file ? art.file : folder ? art.workspace : undefined;
    const hint = language || activity || (file ? 'File' : 'Workspace');
    const detail = [activity, settings.customText || 'Chefo'].filter(Boolean).join(' · ');
    const state = [folder, file, language].filter(Boolean).join(' · ');
    return {
        details: detail.length < 2 ? 'Chefo · ' + detail : detail,
        ...(state ? { state: state.length < 2 ? '· ' + state : clean(state, 128) } : {}),
        ...(settings.showElapsed ? { timestamps: { start: context.started } } : {}),
        assets: {
            large_image: asset(art.mascot), large_text: 'Chefo',
            ...(badge ? { small_image: asset(badge), small_text: hint } : {})
        }
    };
}
