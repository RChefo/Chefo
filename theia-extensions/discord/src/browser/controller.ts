// SPDX-License-Identifier: MIT
import { inject, injectable } from '@theia/core/shared/inversify';
import { Disposable, DisposableCollection, Emitter, PreferenceService } from '@theia/core/lib/common';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { EditorManager } from '@theia/editor/lib/browser/editor-manager';
import { WorkspaceService } from '@theia/workspace/lib/browser/workspace-service';
import { DebugSessionManager } from '@theia/debug/lib/browser/debug-session-manager';
import { Client, Context, defaults, prefix, project, readSettings, Server, Status } from '../common/activity.js';

export const Transport = Symbol('DiscordTransport');

@injectable()
export class PresenceController implements FrontendApplicationContribution {
    @inject(PreferenceService) protected readonly prefs: PreferenceService;
    @inject(EditorManager) protected readonly editors: EditorManager;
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
            const focus = () => { input(); this.refresh(true); };
            for (const event of ['keydown', 'pointerdown', 'pointermove', 'wheel']) {
                window.addEventListener(event, input, { passive: true, capture: true });
                listeners.push(Disposable.create(() => window.removeEventListener(event, input, true)));
            }
            window.addEventListener('focus', focus);
            listeners.push(Disposable.create(() => window.removeEventListener('focus', focus)));
            let language: Disposable | undefined;
            const editor = () => {
                language?.dispose();
                language = this.editors.currentEditor?.editor.onLanguageChanged(() => this.refresh());
                this.refresh();
            };
            listeners.push(Disposable.create(() => language?.dispose()));
            listeners.push(this.editors.onCurrentEditorChanged(editor));
            listeners.push(this.workspace.onWorkspaceChanged(() => this.refresh()));
            listeners.push(this.debug.onDidChange(() => this.refresh()));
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
        const editor = this.editors.currentEditor?.editor;
        const root = editor ? this.workspace.getWorkspaceRootUri(editor.uri) : this.workspace.tryGetRoots()[0]?.resource;
        return {
            started: this.started,
            mode: this.idle ? 'Idle' : this.debug.inDebugMode ? 'Debugging' : editor ? 'Editing' : undefined,
            file: editor?.uri.path.base, language: editor?.document.languageId, project: root?.path.base
        };
    }

    preview() {
        const context = this.context();
        // Never show sample details as live data while actually connected.
        const sample = !this.settings.enabled && !context.file;
        if (sample) {
            context.mode ??= 'Editing';
            context.file = 'demo.js';
            context.language = 'javascript';
            context.project ??= 'Demo';
        }
        return { sample, activity: project(this.settings, context) };
    }

    private refresh(immediate = false): void {
        if (this.closed) { return; }
        if (this.settings.enabled) {
            const activity = project(this.settings, this.context());
            const serialized = JSON.stringify(activity);
            if (immediate || serialized !== this.last) {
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
