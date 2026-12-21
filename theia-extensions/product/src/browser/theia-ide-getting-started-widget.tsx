/********************************************************************************
 * Copyright (C) 2020 EclipseSource and others.
 * SPDX-License-Identifier: MIT
 ********************************************************************************/
import * as React from '@theia/core/shared/react';
import { inject, injectable } from '@theia/core/shared/inversify';
import { codicon, Message } from '@theia/core/lib/browser';
import { CommonCommands } from '@theia/core/lib/browser/common-commands';
import { GettingStartedWidget } from '@theia/getting-started/lib/browser/getting-started-widget';
import { VSXEnvironment } from '@theia/vsx-registry/lib/common/vsx-environment';
import { nls } from '@theia/core/lib/common/nls';

@injectable()
export class TheiaIDEGettingStartedWidget extends GettingStartedWidget {
    @inject(VSXEnvironment) protected readonly vsxEnvironment: VSXEnvironment;
    protected vscodeApiVersion: string;

    protected override async doInit(): Promise<void> {
        this.node.tabIndex = -1;
        await super.doInit();
        this.title.iconClass = 'chefo-welcome-icon';
        this.vscodeApiVersion = await this.vsxEnvironment.getVscodeApiVersion();
        await this.preferenceService.ready;
        this.update();
    }

    protected override onActivateRequest(msg: Message): void {
        const start = this.node.querySelector<HTMLButtonElement>('.chef-actions button');
        if (start) { start.focus({ preventScroll: true }); }
        else if (this.walkthroughService.selectedWalkthrough) { super.onActivateRequest(msg); }
        else { this.node.focus({ preventScroll: true }); }
    }

    private action(icon: string, label: string, run: () => unknown): React.ReactNode {
        return <button type="button" className="chef-action" onClick={run}>
            <i aria-hidden="true" className={codicon(icon)}/>{label}
            <i aria-hidden="true" className={codicon('arrow-right')}/>
        </button>;
    }

    protected override render(): React.ReactNode {
        if (this.walkthroughService.selectedWalkthrough) { return this.renderSelectedWalkthrough(); }
        const t = nls.localizeByDefault;
        return <main className="chef-home">
            <div className="chef-sheet">
                <header>
                    <div>
                        <div className="chef-version">DESKTOP &nbsp; / &nbsp; {this.applicationInfo?.version}</div>
                        <h1>Chefo<span>.</span></h1>
                        <div className="chef-sub">Your coding workspace</div>
                    </div>
                    <div className="chef-studio" aria-hidden="true"/>
                </header>
                <div className="chef-layout">
                    <section>
                        <h2>{t('Start')}</h2>
                        <div className="chef-actions">
                            {this.action('folder-opened', t('Open Folder'), this.doOpenFolder)}
                            {this.action('new-file', t('New File...'), this.doCreateFile)}
                            {this.action('go-to-file', t('Open File'), this.doOpenFile)}
                            {this.action('root-folder', t('Open Workspace'), this.doOpenWorkspace)}
                        </div>
                        {this.renderRecentWorkspaces()}
                    </section>
                    <section>
                        <h2>Customize</h2>
                        <div className="chef-custom">
                            {this.action('color-mode', t('Color Theme'), () => this.commandRegistry.executeCommand(CommonCommands.SELECT_COLOR_THEME.id))}
                            {this.action('extensions', t('Extensions'), () => this.commandRegistry.executeCommand('vsxExtensions.toggle'))}
                            {this.action('settings-gear', t('Open Settings'), this.doOpenPreferences)}
                            {this.action('keyboard', t('Keyboard Shortcuts'), this.doOpenKeyboardShortcuts)}
                            {this.aiIsIncluded && this.action('sparkle', 'AI Configuration', this.doOpenAiConfiguration)}
                        </div>
                        {this.renderWalkthroughs()}
                    </section>
                </div>
                <details><summary>Help &amp; resources</summary>{this.action('book', 'Chefo user guide', () => this.doOpenExternalLink('https://github.com/RChefo/Chefo#using-chefo'))}{this.renderHelp()}</details>
                <footer>{this.renderPreferences()}<span>VS Code API {this.vscodeApiVersion}</span></footer>
            </div>
        </main>;
    }
}
