// SPDX-License-Identifier: MIT
import * as React from '@theia/core/shared/react';
import { injectable } from '@theia/core/shared/inversify';
import { AbstractToolbarContribution } from '@theia/toolbar/lib/browser/abstract-toolbar-contribution';
import { ToolbarDefaults } from '@theia/toolbar/lib/browser/toolbar-defaults';

const id = 'chefo.find';

@injectable()
export class FindControl extends AbstractToolbarContribution {
    readonly id = id;
    render(): React.ReactNode {
        const command = 'file-search.openFile';
        const shortcut = this.resolveKeybindingForCommand(command).trim().slice(1, -1);
        return <button className="chef-find" type="button" aria-label="Find files"
            onClick={() => this.commandService.executeCommand(command)}>
            <i className="codicon codicon-search" aria-hidden="true"/>
            <span>Find files</span>{shortcut && <kbd>{shortcut}</kbd>}
        </button>;
    }
}

// Add to the stock layout. The toolbar controller still owns user edits and persistence.
export function chefoToolbar(): ReturnType<typeof ToolbarDefaults> {
    const layout = ToolbarDefaults();
    layout.items.center = [[{ id, group: 'contributed' }]];
    const palette = layout.items.right[0].find(item => item.id === 'workbench.action.showCommands');
    if (palette && 'icon' in palette) { Object.assign(palette, { icon: 'codicon codicon-list-selection' }); }
    layout.items.right[0].unshift({ id: 'terminal:new', command: 'terminal:new', icon: 'codicon codicon-terminal-powershell', tooltip: 'New Terminal' });
    return layout;
}
