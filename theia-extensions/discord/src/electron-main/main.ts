// SPDX-License-Identifier: MIT
import { ContainerModule, injectable } from '@theia/core/shared/inversify';
import { ElectronConnectionHandler } from '@theia/core/lib/electron-main/messaging/electron-connection-handler';
import { ElectronMainApplicationContribution } from '@theia/core/lib/electron-main/electron-main-application';
import { JsonRpcConnectionHandler } from '@theia/core/lib/common/messaging/proxy-factory';
import { Client, path, Server } from '../common/activity.js';
import { DiscordRpc } from './rpc.js';

@injectable()
class PresenceHost implements ElectronMainApplicationContribution {
    private owner?: Client;
    private readonly rpc = new DiscordRpc(status => this.owner?.notifyStatus(status));

    session(client: Client): Server {
        return {
            notifyUpdate: (activity, foreground, immediate) => {
                if (this.owner && client !== this.owner && !foreground) { return; }
                if (client !== this.owner) {
                    this.owner?.notifyStatus('Paused');
                    this.owner = client;
                    client.notifyStatus(this.rpc.status);
                    immediate = true;
                }
                this.rpc.update(activity, immediate);
            },
            notifyDisable: () => {
                this.rpc.stop();
                this.owner = undefined;
            }
        };
    }

    disconnect(client: Client): void {
        if (client === this.owner) { this.onStop(); }
    }

    onStop(): void {
        this.owner = undefined;
        this.rpc.stop();
    }
}

export default new ContainerModule(bind => {
    bind(PresenceHost).toSelf().inSingletonScope();
    bind(ElectronMainApplicationContribution).toService(PresenceHost);
    bind(ElectronConnectionHandler).toDynamicValue(ctx =>
        new JsonRpcConnectionHandler<Client>(path, client => {
            const host = ctx.container.get(PresenceHost);
            client.onDidCloseConnection(() => host.disconnect(client));
            return host.session(client);
        })
    ).inSingletonScope();
});
