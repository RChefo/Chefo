// SPDX-License-Identifier: MIT
import { inject, injectable } from '@theia/core/shared/inversify';
import { Disposable, DisposableCollection, Emitter, PreferenceService } from '@theia/core/lib/common';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { EditorManager } from '@theia/editor/lib/browser/editor-manager';
import { EditorWidget } from '@theia/editor/lib/browser/editor-widget';
import { ApplicationShell } from '@theia/core/lib/browser/shell/application-shell';
import { WorkspaceService } from '@theia/workspace/lib/browser/workspace-service';
import { DebugSessionManager } from '@theia/debug/lib/browser/debug-session-manager';
import { Client, Context, defaults, prefix, project, readSettings, Server, Status } from '../common/activity.js';

export const Transport = Symbol('DiscordTransport');

@injectable()
export class PresenceController implements FrontendApplicationContribution {
    @inject(PreferenceService) protected readonly prefs: PreferenceService;
    @inject(EditorManager) protected readonly editors: EditorManager;
    @inject(ApplicationShell) protected readonly shell: ApplicationShell;
    @inject(WorkspaceService) protected readonly workspace: WorkspaceService;
    @inject(DebugSessionManager) protected readonly debug: DebugSessionManager;
    @inject(Transport) protected readonly createServer: (client: Client) => Server;
    private readonly changed = new Emitter<void>();
    private readonly disposables = new DisposableCollection();
    private tracking?: DisposableCollection;
    private transport?: Server;
    private viewers = 0;
    private started = Math.floor(Date.now() / 1000);
    private active = Date.now();
    private timer?: number;
    private idle = false;
    private last = '';
    private closed = false;
    private settings = { ...defaults };
    private connection: Status = 'Off';

    get status(): Status { return this.settings.enabled ? this.connection : 'Off'; }

    onStart(): void {
        void this.prefs.ready.then(() => {
            if (this.closed) { return; }
            this.disposables.push(this.prefs.onPreferencesChanged(changes => {
                if (changes.some(change => change.preferenceName.startsWith(prefix))) { this.loadPreferences(); }
            }));
            this.loadPreferences();
        });
    }

    private loadPreferences(): void {
        const previous = this.settings;
        // Never let a project, folder, language override or startup flag opt a user in.
        this.settings = readSettings(name => this.prefs.inspect(name)?.globalValue);
        if (previous.showLine !== this.settings.showLine) {
            this.tracking?.dispose();
            this.tracking = undefined;
        }
        if (previous.enabled && !this.settings.enabled) { this.suspend(); }
        if (!previous.enabled && this.settings.enabled) {
            this.connection = 'Waiting for Discord';
            this.started = Math.floor(Date.now() / 1000);
            this.active = Date.now();
            this.transport ??= this.createServer({ notifyStatus: value => {
                this.connection = value;
                this.changed.fire();
            } });
        }
        this.track();
        this.refresh(true);
    }

    suspend(): void {
        this.settings.enabled = false;
        this.transport?.notifyDisable();
        this.last = '';
        this.connection = 'Off';
        this.changed.fire();
        this.track();
    }

    watch(listener: () => void): Disposable {
        this.viewers++;
        this.track();
        const subscription = this.changed.event(listener);
        listener();
        return Disposable.create(() => {
            subscription.dispose();
            this.viewers--;
            this.track();
        });
    }

    private track(): void {
        window.clearTimeout(this.timer);
        if (this.closed || (!this.settings.enabled && !this.viewers)) {
            this.tracking?.dispose();
            this.tracking = undefined;
            return;
        }
        if (!this.tracking) {
            const listeners = this.tracking = new DisposableCollection();
            this.active = Date.now();
            const input = () => {
                this.active = Date.now();
                if (this.idle) { this.checkIdle(); }
            };
            const focus = () => { input(); this.refresh(false, true); };
            for (const event of ['keydown', 'pointerdown', 'pointermove', 'wheel']) {
                window.addEventListener(event, input, { passive: true, capture: true });
                listeners.push(Disposable.create(() => window.removeEventListener(event, input, true)));
            }
            window.addEventListener('focus', focus);
            listeners.push(Disposable.create(() => window.removeEventListener('focus', focus)));
            let language: Disposable | undefined;
            let cursor: Disposable | undefined;
            let transition: number | undefined;
            let firstEvent: number | undefined;
            const schedule = () => {
                window.clearTimeout(transition);
                // Collapse bursts but still follow a held navigation key.
                firstEvent ??= performance.now();
                transition = window.setTimeout(() => {
                    firstEvent = undefined;
                    this.refresh();
                }, Math.max(0, Math.min(160, firstEvent + 750 - performance.now())));
            };
            const editor = () => {
                language?.dispose();
                cursor?.dispose();
                const active = this.editors.currentEditor?.editor;
                language = active?.onLanguageChanged(schedule);
                if (active && this.settings.showLine) {
                    let previous = active.cursor.line;
                    cursor = active.onCursorPositionChanged(position => {
                        if (position.line === previous) { return; }
                        previous = position.line;
                        schedule();
                    });
                }
                schedule();
            };
            listeners.push(Disposable.create(() => window.clearTimeout(transition)));
            listeners.push(Disposable.create(() => language?.dispose()));
            listeners.push(Disposable.create(() => cursor?.dispose()));
            listeners.push(this.editors.onCurrentEditorChanged(editor));
            listeners.push(this.shell.onDidChangeCurrentWidget(schedule));
            listeners.push(this.shell.onDidChangeActiveWidget(schedule));
            listeners.push(this.workspace.onWorkspaceChanged(schedule));
            listeners.push(this.debug.onDidChange(schedule));
            editor();
        }
        this.checkIdle();
    }

    private checkIdle(): void {
        window.clearTimeout(this.timer);
        const remaining = this.active + this.settings.idleMinutes * 60000 - Date.now();
        const idle = remaining <= 0;
        if (!idle) { this.timer = window.setTimeout(() => this.checkIdle(), remaining); }
        if (idle !== this.idle) {
            this.idle = idle;
            this.refresh(true);
        }
    }

    private context(): Context {
        const widget = this.shell.activeWidget ?? this.shell.currentWidget;
        const editor = widget instanceof EditorWidget ? widget.editor : undefined;
        const id = widget?.id ?? 'workbench';
        const debugging = this.debug.inDebugMode && (!!editor || /^debug/.test(id));
        const frame = debugging && !editor ? this.debug.currentSession?.currentFrame?.source?.uri : undefined;
        const uri = editor?.uri ?? frame;
        const roots = this.workspace.tryGetRoots();
        const root = uri ? this.workspace.getWorkspaceRootUri(uri) : undefined;
        const folder = root?.path.base ?? (uri?.scheme === 'file' ? uri.parent.path.base :
            roots.length === 1 ? roots[0].resource.path.base : this.workspace.workspace?.resource.path.name);
        return {
            started: this.started,
            mode: this.idle ? 'Idle' : debugging ? 'Debugging' : editor ? 'Editing' : undefined,
            view: !editor && !debugging ? id : undefined,
            file: uri?.path.base, line: editor && this.settings.showLine ? editor.cursor.line + 1 : undefined,
            language: editor?.document.languageId, project: folder
        };
    }

    preview() {
        const context = this.context();
        // Never show sample details as live data while actually connected.
        const sample = !this.settings.enabled && !context.file;
        if (sample) {
            context.view = undefined;
            context.mode ??= 'Editing';
            context.file = 'demo.js';
            context.line = 42;
            context.language = 'javascript';
            context.project ??= 'Demo';
        }
        return { sample, activity: project(this.settings, context) };
    }

    private refresh(immediate = false, claimFocus = false): void {
        if (this.closed) { return; }
        if (this.settings.enabled) {
            const activity = project(this.settings, this.context());
            const serialized = JSON.stringify(activity);
            if (immediate || claimFocus || serialized !== this.last) {
                this.last = serialized;
                this.transport?.notifyUpdate(activity, document.hasFocus(), immediate);
            }
        }
        if (this.viewers) { this.changed.fire(); }
    }

    onStop(): void {
        this.closed = true;
        this.track();
        this.disposables.dispose();
        this.changed.dispose();
        // The Electron host drops this connection without clearing another window's activity.
    }
}
