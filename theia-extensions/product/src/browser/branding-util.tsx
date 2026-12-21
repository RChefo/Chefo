/********************************************************************************
 * Copyright (C) 2020 EclipseSource and others.
 * SPDX-License-Identifier: MIT
 ********************************************************************************/
import * as React from '@theia/core/shared/react';
import { WindowService } from '@theia/core/lib/browser/window/window-service';

export function renderProductName(): React.ReactNode {
    return <h1>Chefo</h1>;
}

export function renderBrandingSections({ windowService }: { windowService: WindowService }): React.ReactNode {
    const repo = 'https://github.com/RChefo/Chefo';
    const links = new Map([
        ['User guide', repo + '#using-chefo'], ['Report an issue', repo + '/issues/new'],
        ['Releases', repo + '/releases'], ['Source & licenses', repo],
        ['Open VSX', 'https://open-vsx.org'], ['Collaboration', 'https://www.open-collab.tools/'],
        ['Theia support', 'https://theia-ide.org/support/']
    ]);
    return <div className="chefo-about">
        <p>Chefo is an independent desktop IDE built on Eclipse Theia. Eclipse Theia is a trademark of the Eclipse Foundation.</p>
        <p>Browse extensions in Extensions, share workspaces with Collaborate and check for updates in Help.</p>
        <nav>{Array.from(links, ([label, url]) =>
            <button key={label} onClick={() => windowService.openNewWindow(url, { external: true })}>{label}</button>)}</nav>
    </div>;
}
