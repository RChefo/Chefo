// SPDX-License-Identifier: MIT
import { ContainerModule, inject, injectable, interfaces } from '@theia/core/shared/inversify';
import { Disposable, PreferenceContribution, PreferenceSchema, PreferenceScope } from '@theia/core/lib/common';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { ElectronIpcConnectionProvider } from '@theia/core/lib/electron-browser/messaging/electron-ipc-connection-source';
import { PreferenceLayoutProvider } from '@theia/preferences/lib/browser/util/preference-layout';
import { Preference } from '@theia/preferences/lib/browser/util/preference-types';
import { PreferenceBooleanInputRenderer } from '@theia/preferences/lib/browser/views/components/preference-boolean-input';
import { PreferenceLeafNodeRendererContribution, PreferenceNodeRendererContribution } from '@theia/preferences/lib/browser/views/components/preference-node-renderer-creator';
import { Client, defaults, path, prefix, Server, Settings, title } from '../common/activity.js';
import { PresenceController, Transport } from './controller.js';
import '../../src/browser/style.css';
import '../../src/browser/badges.css';

const descriptions: Record<keyof Settings, string> = {
    enabled: 'Share Chefo activity with Discord desktop. Choose what to include below. Your Discord audience may see these details.',
    showProject: 'Show the workspace folder name only.',
    showFile: 'Show the current file name, including its extension.',
    showLine: 'Show the current editor line number. This works even when the file name is hidden.',
    showLanguage: 'Use the active language icon as the large image. No language name is shown.',
    showElapsed: 'Show time since sharing began in this session.',
    showEditing: 'Include the editing state while working.',
    showDebugging: 'Include the debugging state during a debug session.',
    showIdle: 'Include the idle state after inactivity.',
    showViews: 'Show which view is active, such as AI Chat or Terminal. Chat messages, searches and terminal commands stay private.',
    hideWhenIdle: 'Clear all activity while idle. This takes priority over Show Idle.',
    idleMinutes: 'Minutes before going idle, from 1 to 120.',
    customText: 'Append a public note to the activity line. Up to 48 characters. Avoid private information.'
};
const schema: PreferenceSchema = { scope: PreferenceScope.User, properties: {} };
for (const key of Object.keys(defaults) as (keyof Settings)[]) {
    const value = defaults[key];
    schema.properties[prefix + key] = {
        type: typeof value === 'boolean' ? 'boolean' : typeof value === 'number' ? 'integer' : 'string',
        default: value, description: descriptions[key], scope: PreferenceScope.User,
        ...(key === 'idleMinutes' ? { minimum: 1, maximum: 120 } : {}),
        ...(key === 'customText' ? { maxLength: 48 } : {})
    };
}

@injectable()
class Layout extends PreferenceLayoutProvider {
    private readonly sections = [...super.getLayout(), {
        id: 'discordRichPresence', label: 'Discord Rich Presence', settings: Object.keys(schema.properties)
    }];
    override getLayout() { return this.sections; }
}

@injectable()
class Preview extends PreferenceBooleanInputRenderer {
    @inject(PresenceController) protected readonly controller: PresenceController;
    private observer?: IntersectionObserver;
    private sizing?: ResizeObserver;
    private watch?: Disposable;
    private clock?: number;

    protected override handleUserInteraction(): Promise<void> {
        if (!this.interactable.checked) { this.controller.suspend(); }
        return super.handleUserInteraction();
    }

    protected override createDomNode(): HTMLLIElement {
        const node = super.createDomNode();
        this.interactable.setAttribute('aria-label', 'Enable Discord Rich Presence');
        const card = document.createElement('section');
        card.className = 'chef-rpc';
        card.setAttribute('aria-label', 'Discord activity preview');
        node.appendChild(card);
        const element = (parent: HTMLElement, name: string, text = '') => {
            const item = document.createElement('div');
            item.className = 'chef-rpc-' + name;
            item.textContent = text;
            parent.appendChild(item);
            return item;
        };
        const header = element(card, 'header');
        const label = element(header, 'label');
        const status = element(header, 'status');
        status.setAttribute('role', 'status');
        const row = element(card, 'row');
        const logo = element(row, 'logo');
        logo.title = 'Chefo';
        const badge = element(logo, 'badge');
        const info = element(row, 'info');
        const name = element(info, 'name');
        const details = element(info, 'details');
        const state = element(info, 'state');
        const elapsed = element(info, 'time');
        const render = () => {
            const { activity, sample } = this.controller.preview();
            label.textContent = sample ? 'Preview · sample file' : 'Live preview';
            status.textContent = this.controller.status;
            card.dataset.sharing = String(this.controller.status === 'Sharing');
            name.textContent = activity ? title : 'Activity hidden while idle';
            details.textContent = activity?.details ?? '';
            state.textContent = activity?.state ?? '';
            badge.dataset.key = activity?.assets.large_image.split('/').pop()?.replace(/\.png$/, '') ?? '';
            badge.title = activity?.assets.large_text ?? '';
            logo.hidden = !activity;
            window.clearInterval(this.clock);
            elapsed.textContent = '';
            const start = activity?.timestamps?.start;
            if (start) {
                const tick = () => {
                    const seconds = Math.max(0, Math.floor(Date.now() / 1000) - start);
                    elapsed.textContent = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
                        .map(n => String(n).padStart(2, '0')).join(':') + ' elapsed';
                };
                tick();
                this.clock = window.setInterval(tick, 1000);
            }
        };
        this.sizing = new ResizeObserver(() => {
            const panel = node.parentElement;
            if (!panel) { return; }
            node.classList.toggle('chef-rpc-wide', node.clientWidth > 600);
            node.classList.toggle('chef-rpc-pin', panel.clientHeight > node.offsetHeight + 320);
        });
        this.sizing.observe(node);
        this.observer = new IntersectionObserver(entries => {
            if (entries[entries.length - 1].isIntersecting) {
                this.watch ??= this.controller.watch(render);
                if (node.parentElement) { this.sizing?.observe(node.parentElement); }
            } else { this.stopPreview(); }
        });
        this.observer.observe(card);
        return node;
    }

    private stopPreview(): void {
        this.watch?.dispose();
        this.watch = undefined;
        window.clearInterval(this.clock);
    }

    override dispose(): void {
        this.sizing?.disconnect();
        this.observer?.disconnect();
        this.stopPreview();
        super.dispose();
    }
}

@injectable()
class PreviewContribution extends PreferenceLeafNodeRendererContribution {
    id = 'chefo-discord-preview';
    canHandleLeafNode(node: Preference.LeafNode): number { return node.preferenceId === prefix + 'enabled' ? 100 : 0; }
    createLeafNodeRenderer(container: interfaces.Container): Preview {
        container.bind(Preview).toSelf();
        return container.get(Preview);
    }
}

export default new ContainerModule((bind, _unbind, _bound, rebind) => {
    bind(PreferenceContribution).toConstantValue({ schema });
    rebind(PreferenceLayoutProvider).to(Layout).inSingletonScope();
    bind(PreferenceNodeRendererContribution).to(PreviewContribution).inSingletonScope();
    bind(Transport).toFactory(ctx => (client: Client) => ElectronIpcConnectionProvider.createProxy<Server>(ctx.container, path, client));
    bind(PresenceController).toSelf().inSingletonScope();
    bind(FrontendApplicationContribution).toService(PresenceController);
});
