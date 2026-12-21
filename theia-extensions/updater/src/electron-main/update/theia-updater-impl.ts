/********************************************************************************
 * Copyright (C) 2020 TypeFox, EclipseSource and others.
 *
 * This program and the accompanying materials are made available under the
 * terms of the MIT License, which is available in the project root.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { ElectronMainApplication, ElectronMainApplicationContribution } from '@theia/core/lib/electron-main/electron-main-application';
import { TheiaUpdater, TheiaUpdaterClient, UpdaterSettings } from '../../common/updater/theia-updater.js';
import { injectable } from '@theia/core/shared/inversify';
import { CancellationToken } from 'builder-util-runtime';
import electronUpdater from 'electron-updater';
import log from 'electron-log';

// `electron-updater` defines `autoUpdater` with a getter and `electron-log` assigns `module.exports`,
// so Node can't detect their named exports: import them as a whole.
const { autoUpdater } = electronUpdater;

autoUpdater.logger = log;
log.transports.file.level = 'info';

@injectable()
export class TheiaUpdaterImpl implements TheiaUpdater, ElectronMainApplicationContribution {

    protected clients: Array<TheiaUpdaterClient> = [];
    protected settings: UpdaterSettings = {
        checkForUpdates: false,
        autoInstall: true,
        checkInterval: 60,
        channel: 'stable'
    };

    private initialCheck: boolean = true;
    private reportOnFirstRegistration: boolean = false;
    private notifyIfNoUpdate: boolean = false;
    private cancellationToken: CancellationToken = new CancellationToken();
    private updateCheckTimer: NodeJS.Timeout | undefined;

    constructor() {
        autoUpdater.autoDownload = false;
        autoUpdater.autoInstallOnAppQuit = true;
        autoUpdater.on('update-available', (info: { version: string }) => {
            const automatic = !this.notifyIfNoUpdate && this.settings.checkForUpdates && this.settings.autoInstall;
            this.notifyIfNoUpdate = false;
            if (automatic && process.platform === 'win32') {
                this.downloadUpdate();
                return;
            }
            if (this.initialCheck) {
                this.initialCheck = false;
                if (this.clients.length === 0) {
                    this.reportOnFirstRegistration = true;
                }
            }
            const updateInfo = { version: info.version };
            this.clients.forEach(c => c.updateAvailable(true, updateInfo));
        });
        autoUpdater.on('update-not-available', () => {
            const notifyIfNoUpdate = this.notifyIfNoUpdate;
            this.notifyIfNoUpdate = false;
            if (this.initialCheck) {
                this.initialCheck = false;
            }
            this.clients.forEach(c => c.updateAvailable(false, undefined, notifyIfNoUpdate));
        });

        autoUpdater.on('update-downloaded', () => {
            this.clients.forEach(c => c.notifyReadyToInstall());
        });

        autoUpdater.on('error', (err: unknown) => {
            this.notifyIfNoUpdate = false;
            if (err instanceof Error && err.message.includes('cancelled')) {
                return;
            }
            const errorLogPath = log.transports.file.getFile().path;
            this.clients.forEach(c => c.reportError({ message: 'An error has occurred while attempting to update.', errorLogPath }));
        });
    }

    checkForUpdates(notifyIfNoUpdate = true): void {
        this.notifyIfNoUpdate = this.notifyIfNoUpdate || notifyIfNoUpdate;
        autoUpdater.allowPrerelease = this.settings.channel === 'preview';
        autoUpdater.setFeedURL({ provider: 'github', owner: 'RChefo', repo: 'Chefo' });
        // The error event already notifies clients and records details in the log.
        void autoUpdater.checkForUpdates().catch(error => log.error(error));
    }

    setUpdaterSettings(settings: UpdaterSettings): void {
        const settingsChanged = this.settings.checkForUpdates !== settings.checkForUpdates ||
            this.settings.autoInstall !== settings.autoInstall ||
            this.settings.checkInterval !== settings.checkInterval ||
            this.settings.channel !== settings.channel;
        this.settings = settings;
        if (settingsChanged) {
            this.scheduleUpdateChecks();
        }
    }

    onRestartToUpdateRequested(): void {
        autoUpdater.quitAndInstall();
    }

    cancel(): void {
        log.info('Update cancelled by user');
        this.cancellationToken.cancel();
        this.clients.forEach(c => c.reportCancelled());
    }

    downloadUpdate(): void {
        log.info('Downloading update');
        this.cancellationToken = new CancellationToken();
        void autoUpdater.downloadUpdate(this.cancellationToken).catch(error => log.error(error));

    }

    onStart(application: ElectronMainApplication): void {
    }

    onStop(application: ElectronMainApplication): void {
        this.stopUpdateCheckTimer();
    }

    private scheduleUpdateChecks(): void {
        this.stopUpdateCheckTimer();

        if (!this.settings.checkForUpdates) {
            return;
        }

        this.checkForUpdates(false);

        const intervalMs = Math.min(10080, Math.max(this.settings.checkInterval || 60, 1)) * 60 * 1000;

        this.updateCheckTimer = setInterval(() => {
            if (this.settings.checkForUpdates) {
                this.checkForUpdates(false);
            }
        }, intervalMs);
    }

    private stopUpdateCheckTimer(): void {
        if (this.updateCheckTimer) {
            clearInterval(this.updateCheckTimer);
            this.updateCheckTimer = undefined;
        }
    }

    setClient(client: TheiaUpdaterClient | undefined): void {
        if (client) {
            this.clients.push(client);
            if (this.reportOnFirstRegistration) {
                this.reportOnFirstRegistration = false;
                this.clients.forEach(c => c.updateAvailable(true));
            }
        }
    }

    disconnectClient(client: TheiaUpdaterClient): void {
        const index = this.clients.indexOf(client);
        if (index !== -1) {
            this.clients.splice(index, 1);
        }
    }

    dispose(): void {
        this.stopUpdateCheckTimer();
        this.clients.forEach(this.disconnectClient.bind(this));
    }

}
