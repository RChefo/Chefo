/********************************************************************************
 * Copyright (C) 2020 TypeFox, EclipseSource and others.
 *
 * This program and the accompanying materials are made available under the
 * terms of the MIT License, which is available in the project root.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import {
    Command,
    CommandContribution,
    CommandRegistry,
    Emitter,
    MenuContribution,
    MenuModelRegistry,
    MenuPath,
    MessageService,
    Progress
} from '@theia/core/lib/common';
import { PreferenceService } from '@theia/core/lib/common';
import { TheiaUpdater, TheiaUpdaterClient, UpdaterError, UpdateInfo, UpdateAvailabilityInfo } from '../../common/updater/theia-updater.js';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { CommonMenus } from '@theia/core/lib/browser';
import { ApplicationShell, Saveable } from '@theia/core/lib/browser';

export namespace TheiaUpdaterCommands {

    const category = 'Chefo Updates';

    export const CHECK_FOR_UPDATES: Command = {
        id: 'electron-theia:check-for-updates',
        label: 'Check for Updates...',
        category
    };



}

export namespace TheiaUpdaterMenu {
    /**
     * `Help` is where desktop applications conventionally offer the update check, VS Code included. On macOS
     * it would belong in the application menu, but Theia builds that one from a fixed template, so `Help` is
     * used on every platform.
     *
     * The entries go straight into `Help` rather than into a group of their own: a group is positioned by its
     * id, so only an action registered directly can be placed with an `order`.
     */
    export const MENU_PATH: MenuPath = CommonMenus.HELP;
}

@injectable()
export class TheiaUpdaterClientImpl implements TheiaUpdaterClient {

    @inject(ApplicationShell) protected readonly shell: ApplicationShell;
    readonly progress = new Emitter<{message:string; percent:number; cancelable:boolean}>();
    async canRestart(): Promise<boolean> {
        return !this.shell.widgets.some(widget=>Saveable.isDirty(widget));
    }
    notifyProgress(message:string,percent:number,cancelable:boolean):void {
        this.progress.fire({message,percent,cancelable});
    }

    protected readonly onUpdateAvailableEmitter = new Emitter<UpdateAvailabilityInfo>();
    readonly onUpdateAvailable = this.onUpdateAvailableEmitter.event;

    protected readonly onErrorEmitter = new Emitter<UpdaterError>();
    readonly onError = this.onErrorEmitter.event;

    protected readonly onCancelEmitter = new Emitter<void>();
    readonly onCancel = this.onCancelEmitter.event;

    updateAvailable(available: boolean, updateInfo?: UpdateInfo, notifyIfNoUpdate = true): void {
        this.onUpdateAvailableEmitter.fire({ available, updateInfo, notifyIfNoUpdate });
    }

    reportError(error: UpdaterError): void {
        this.onErrorEmitter.fire(error);
    }

    reportCancelled(): void {
        this.onCancelEmitter.fire();
    }

}

@injectable()
export class TheiaUpdaterFrontendContribution implements CommandContribution, MenuContribution {

    @inject(MessageService)
    protected readonly messageService: MessageService;

    @inject(TheiaUpdater)
    protected readonly updater: TheiaUpdater;

    @inject(TheiaUpdaterClientImpl)
    protected readonly updaterClient: TheiaUpdaterClientImpl;

    @inject(PreferenceService)
    private readonly preferenceService: PreferenceService;

    private progress?: Promise<Progress>;
    private cancelable = false;

    @postConstruct()
    protected init(): void {
        this.updaterClient.onUpdateAvailable(({available,updateInfo,notifyIfNoUpdate})=>{
            if (available && updateInfo) { void this.showOffer(updateInfo); }
            else if (notifyIfNoUpdate) { void this.messageService.info('Chefo is up to date on this channel.'); }
        });
        this.updaterClient.progress.event(({message,percent,cancelable})=>{
            if (this.progress && cancelable!==this.cancelable) { this.stopProgress(); }
            if (!this.progress) {
                this.cancelable=cancelable;
                const progress = this.messageService.showProgress({ text:'Chefo Update', options:{cancelable} },
                    ()=>{ if (this.progress===progress && cancelable) { this.updater.cancel(); } });
                this.progress=progress;
            }
            void this.progress.then(p=>p.report({message,work:{done:percent,total:100}}));
        });
        this.updaterClient.onError(({message})=>{
            this.stopProgress();
            if (message.startsWith('Save all files')) {
                void this.messageService.warn(message, { timeout: 4000 });
            } else {
                void this.messageService.error(message);
            }
        });
        this.updaterClient.onCancel(()=>{
            this.stopProgress();
            void this.messageService.info('Chefo update canceled.');
        });
        void this.preferenceService.ready.then(()=>this.syncUpdaterSettings());
        this.preferenceService.onPreferenceChanged(e=>{
            if (e.preferenceName.startsWith('updates.')) { this.syncUpdaterSettings(); }
        });
    }

    protected syncUpdaterSettings():void {
        this.updater.setUpdaterSettings({
            checkForUpdates:this.preferenceService.get<boolean>('updates.checkForUpdates',true),
            checkInterval:this.preferenceService.get<number>('updates.checkInterval',60),
            channel:this.preferenceService.get<'stable'|'preview'>('updates.channel','stable')
        });
    }

    registerCommands(registry:CommandRegistry):void {
        registry.registerCommand(TheiaUpdaterCommands.CHECK_FOR_UPDATES,{
            execute:()=>this.updater.checkForUpdates(), isEnabled:()=>!this.progress
        });
    }

    registerMenus(registry:MenuModelRegistry):void {
        registry.registerMenuAction(TheiaUpdaterMenu.MENU_PATH,{
            commandId:TheiaUpdaterCommands.CHECK_FOR_UPDATES.id, order:'z1'
        });
    }

    private async showOffer(info:UpdateInfo): Promise<void> {
        const action=await this.messageService.info('Chefo '+info.version+' is available.\n'+info.notes+
            '\nChefo will restart after installation.', {timeout:0},'Update Now','Later');
        if (action==='Update Now') { void this.updater.downloadUpdate(info.version); }
    }

    private stopProgress():void {
        const progress=this.progress;
        this.progress=undefined;
        if (progress) { void progress.then(p=>p.cancel()); }
    }
}
