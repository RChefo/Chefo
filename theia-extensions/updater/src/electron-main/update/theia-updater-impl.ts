/********************************************************************************
 * Copyright (C) 2020 TypeFox, EclipseSource and others.
 *
 * This program and the accompanying materials are made available under the
 * terms of the MIT License, which is available in the project root.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/


import { ElectronMainApplication, ElectronMainApplicationContribution } from '@theia/core/lib/electron-main/electron-main-application';
import { StopReason } from '@theia/core/lib/common/frontend-application-state';
import { TheiaUpdater, TheiaUpdaterClient, UpdaterSettings } from '../../common/updater/theia-updater.js';
import { injectable } from '@theia/core/shared/inversify';
import { app, net, shell } from 'electron';
import { chmod, copyFile, mkdir, mkdtemp, readFile, realpath, rm, statfs, unlink, writeFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { once } from 'node:events';
import { cleanupFinished, Offer, select, catalogue, assetUrl, authenticate, download, verifyPackage } from './release.js';
import { CheckSchedule } from './schedule.js';
const run = promisify(execFile);
const mac = process.platform === 'darwin';
const arch = mac && app.runningUnderARM64Translation ? 'arm64' : process.arch;

class TransientCheckError extends Error {}
async function metadata(url: string, signal: AbortSignal) {
    const response = await net.fetch(url,{credentials:'omit',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(30000)])})
        .catch(() => { throw new TransientCheckError(); });
    if ((response.status===408 || response.status>=500) && !response.headers.has('retry-after')) {
        throw new TransientCheckError();
    }
    if (!response.ok) { throw Error('GitHub unavailable'); }
    return response.json();
}

async function stageMac(file:string, stage:string, version:string) {
    const mount = join(stage,'image');
    await mkdir(mount);
    await run('/usr/bin/hdiutil',['attach','-readonly','-nobrowse','-mountpoint',mount,file]);
    const incoming = join(stage,'Chefo.app');
    try {
        await run('/usr/bin/ditto',[join(mount,'Chefo.app'),incoming]);
    } finally {
        await run('/usr/bin/hdiutil',['detach',mount]);
    }
    await run('/usr/bin/codesign',['--verify','--deep','--strict',incoming]);
    const plist = join(incoming,'Contents/Info.plist');
    for (const [key,value] of [['CFBundleIdentifier','com.rchefo.chefo'],['CFBundleShortVersionString',version]]) {
        const {stdout} = await run('/usr/bin/plutil',['-extract',key,'raw',plist]);
        if (stdout.trim() !== value) { throw Error('Invalid Mac bundle'); }
    }
    await run('/usr/bin/lipo',[join(incoming,'Contents/MacOS/Chefo'),'-verify_arch',arch==='x64'?'x86_64':'arm64']);
}

@injectable()
export class TheiaUpdaterImpl implements TheiaUpdater, ElectronMainApplicationContribution {
    protected clients: TheiaUpdaterClient[] = [];
    private settings?: UpdaterSettings;
    private readonly schedule = new CheckSchedule();
    private checking?: AbortController;
    private busy = false;
    private active?: AbortController;
    private offer?: Offer;
    private application?: ElectronMainApplication;
    private generation = 0;
    private lastNotice = '';
    private handingOff = false;

    onStart(application: ElectronMainApplication): void {
        this.application=application;
        if (app.isPackaged) {
            const parent = mac ? resolve(process.execPath, '../../../..') : app.getPath('userData');
            setTimeout(() => void cleanupFinished(parent).catch(() => undefined), 60000).unref();
        }
    }
    onStop(): void {
        this.generation++;
        this.schedule.stop();
        this.checking?.abort();
        if (!this.handingOff) { this.active?.abort(); }
    }
    dispose(): void { this.onStop(); this.clients=[]; }
    setClient(client: TheiaUpdaterClient | undefined): void {
        if (!client || this.clients.includes(client)) { return; }
        this.clients.push(client);
        const marker=join(app.getPath('userData'),'chefo-update-failed');
        void readFile(marker).then(async()=>{
            await unlink(marker);
            client.reportError({message:'The previous installation failed. Check your installation and retry the update.'});
        }).catch(()=>undefined);
    }
    disconnectClient(client: TheiaUpdaterClient): void {
        this.clients=this.clients.filter(c=>c!==client);
    }
    private error(message: string): void {
        this.clients.forEach(c=>c.reportError({message}));
    }
    setUpdaterSettings(settings: UpdaterSettings): void {
        const value: UpdaterSettings = {
            checkForUpdates: settings.checkForUpdates===true,
            checkInterval: Math.min(10080,Math.max(15,Math.trunc(settings.checkInterval)||60)),
            channel:settings.channel==='preview'?'preview':'stable'
        };
        if (JSON.stringify(value)===JSON.stringify(this.settings)) { return; }
        this.settings=value;
        this.generation++;
        this.lastNotice='';
        this.offer=undefined;
        this.schedule.stop();
        this.checking?.abort();
        if (value.checkForUpdates && app.isPackaged) {
            this.schedule.start(value.checkInterval, () => this.lookup(false));
        }
    }

    async checkForUpdates(manual=true): Promise<void> {
        await this.lookup(manual);
    }

    private async lookup(manual:boolean): Promise<boolean> {
        if (!app.isPackaged || this.handingOff || this.active) { return false; }
        if (this.busy || !this.clients.length) { return true; }
        const id=this.generation;
        const check=this.checking=new AbortController();
        this.busy=true;
        this.offer=undefined;
        try {
            const release=select(await metadata(catalogue,check.signal),app.getVersion(),this.settings?.channel==='preview');
            if (!release) {
                if (manual && id===this.generation) { this.clients.forEach(c=>c.updateAvailable(false)); }
                return false;
            }
            if (id!==this.generation) { return false; }
            const offer=authenticate(await metadata(assetUrl(release,'chefo-update.json'),check.signal),release,process.platform,arch);
            if (id!==this.generation) { return false; }
            if (!this.clients.length) { return true; }
            this.offer=offer;
            if (!manual && this.lastNotice===offer.version) { return false; }
            this.lastNotice=offer.version;
            this.clients.forEach(c=>c.updateAvailable(true,{version:offer.version,notes:offer.notes}));
            return false;
        } catch (error) {
            if (manual && id===this.generation) { this.error('Could not check for a verified Chefo release. Check your network and try again.'); }
            return error instanceof TransientCheckError && !check.signal.aborted;
        } finally { this.busy=false; this.checking=undefined; }
    }

    cancel(): void { this.active?.abort(); }
    private report(message:string, percent:number, cancelable=true):void {
        this.clients.forEach(c=>c.notifyProgress(message,percent,cancelable));
    }

    private async safeWindow() {
        const windows = this.application?.['windows'];
        const client=this.clients[0];
        const window=windows?.values().next().value;
        if (!window || windows?.size!==1 || this.clients.length!==1 || !await client.canRestart() ||
            windows.size!==1 || windows.values().next().value!==window || this.clients.length!==1 || this.clients[0]!==client) {
            throw Error('Save all files and close additional Chefo windows before updating. Your work is still open.');
        }
        return window;
    }

    async downloadUpdate(version:string):Promise<void> {
        const offer=this.offer;
        if (!app.isPackaged) { return; }
        if (this.checking) {
            this.error('Checking for updates. Wait for the check to finish and try again from Help.');
            this.lastNotice='';
            return;
        }
        if (this.busy) { return; }
        if (!offer || offer.version!==version) {
            this.error('This update notice is no longer current. Check for updates again.');
            return;
        }
        this.offer=undefined;
        this.busy=true;
        const control=this.active=new AbortController();
        const signal=control.signal;
        let stage: string|undefined, mounted=false, assisted=false;
        let failure='Unable to start the update. Check available disk space and try again.';
        try {
            await this.safeWindow();
            const profile=await realpath(app.getPath('userData'));
            const target=await realpath(mac?resolve(process.execPath,'../../..'):dirname(process.execPath));
            if (mac && !target.endsWith('/Chefo.app')) { throw Error('Install Chefo in Applications before updating.'); }
            const parent=mac?dirname(target):profile;
            try { stage=await mkdtemp(join(parent,'.chefo-update-')); }
            catch (error) {
                if (!mac) { throw error; }
                assisted=true;
                stage=await mkdtemp(join(profile,'.chefo-update-'));
            }
            stage=await realpath(stage);
            const volume=await statfs(stage);
            if (volume.bavail*volume.bsize < offer.size+3*1024**3) { throw Error('Free at least 4 GB of disk space and retry.'); }
            const pkg=join(stage,mac?'package.dmg':'package.exe');
            this.report('Connecting to GitHub Releases',0);
            failure='The download was interrupted. Retry from Help → Check for Updates.';
            const timeout=AbortSignal.any([signal,AbortSignal.timeout(3600000)]);
            const response=await net.fetch(offer.url,{signal:timeout,credentials:'omit',cache:'no-store'});
            await download(response,pkg,offer,timeout,p=>this.report('Downloading '+version+' · '+p+'%',Math.floor(p*0.85)));
            failure='Package verification failed. The update was discarded.';
            this.report('Verifying the signed package',86);
            await verifyPackage(pkg,offer,signal);
            signal.throwIfAborted();
            this.active=undefined;
            if (assisted) {
                if (await shell.openPath(pkg)) { throw Error('Unable to open the verified disk image.'); }
                mounted=true;
                this.error('macOS requires permission to replace Chefo. Quit Chefo, drag the verified app to Applications in the open disk image, approve Replace, then reopen Chefo.');
                return;
            }

            this.report('Preparing installation and recovery',90,false);
            failure='Could not stage the update. The existing application has been kept.';
            const helperName=mac?'chefo-helper':'chefo-helper.exe';
            const helper=join(stage,helperName);
            await copyFile(join(process.resourcesPath,'native',helperName),helper);
            if (mac) { await chmod(helper,0o755); }
            await writeFile(join(stage,'prepared'),offer.version,{flag:'wx'});
            const args=[target,profile,stage];
            if (mac) { await stageMac(pkg,stage,offer.version); }
            else {
                await run(helper,['backup',...args],{windowsHide:true});
                await verifyPackage(pkg,offer,signal);
            }
            const window=await this.safeWindow();
            this.report('Installing '+version+' · Restarting Chefo',98,false);
            const child=spawn(helper,['install',...args],{cwd:stage,stdio:'ignore',detached:true,windowsHide:true});
            await once(child,'spawn');
            child.unref();
            const folder=stage;
            // The helper waits outside the installation. No exit marker on veto,
            // a crash, or a later unrelated quit.
            const approve=(_:unknown,code:number)=>writeFileSync(join(folder,code===0?'approved':'cancel'),'');
            app.once('quit',approve);
            this.handingOff=true;
            try {
                if (!await window.close(StopReason.Restart)) { throw Error('Restart canceled. Your work remains open.'); }
                app.quit();
            } catch(error) {
                this.handingOff=false;
                app.removeListener('quit',approve);
                await writeFile(join(folder,'cancel'),'');
                throw error;
            }
        } catch (err) {
            if (control.signal.aborted) { this.clients.forEach(c=>c.reportCancelled()); }
            else {
                const message=err instanceof Error ? err.message : '';
                this.error(/^(Save all files|Restart canceled|Free at least|Install Chefo in)/.test(message)?message:failure);
            }
        } finally {
            this.active=undefined;
            if (!this.handingOff) {
                this.busy=false;
                if (stage && !mounted) { await rm(stage,{recursive:true,force:true,maxRetries:4}).catch(()=>undefined); }
            }
        }
    }
}
