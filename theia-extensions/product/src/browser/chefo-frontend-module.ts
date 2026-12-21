/********************************************************************************
 * Copyright (C) 2020 TypeFox, EclipseSource and others.
 *
 * This program and the accompanying materials are made available under the
 * terms of the MIT License, which is available in the project root.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import '../../src/browser/style/index.css';

import { AIRegistryConfiguration } from '@theia/ai-registry/lib/common/ai-registry-configuration';
import { WidgetFactory } from '@theia/core/lib/browser';
import { AboutDialog } from '@theia/core/lib/browser/about-dialog';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { PluginIconTheme, PluginIconThemeDefinition, PluginIconThemeFactory } from '@theia/plugin-ext/lib/main/browser/plugin-icon-theme-service';
import { FilepathBreadcrumbsContribution } from '@theia/filesystem/lib/browser/breadcrumbs/filepath-breadcrumbs-contribution';
import { MaterialBreadcrumbs, MaterialThemeAdapter } from './material-theme-adapter.js';
import { ChefoThemes } from './themes.js';
import { CommandContribution } from '@theia/core/lib/common/command';
import { ContainerModule } from '@theia/core/shared/inversify';
import { GettingStartedWidget } from '@theia/getting-started/lib/browser/getting-started-widget';
import { MenuContribution } from '@theia/core/lib/common/menu';
import { TheiaIDEAboutDialog } from './theia-ide-about-dialog.js';
import { TheiaIDEAIRegistryConfiguration } from './theia-ide-ai-registry-configuration.js';
import { TheiaIDEContribution } from './theia-ide-contribution.js';
import { TheiaIDEGettingStartedWidget } from './theia-ide-getting-started-widget.js';

import { ToolbarDefaultsFactory } from '@theia/toolbar/lib/browser/toolbar-defaults';
import { ToolbarContribution } from '@theia/toolbar/lib/browser/toolbar-interfaces';
import { FindControl, chefoToolbar } from './toolbar.js';

export default new ContainerModule((bind, _unbind, isBound, rebind) => {
    rebind(FilepathBreadcrumbsContribution).to(MaterialBreadcrumbs).inSingletonScope();
    rebind(PluginIconThemeFactory).toFactory<PluginIconTheme>(({ container }) => (definition: PluginIconThemeDefinition) => {
        const child = container.createChild();
        child.bind(PluginIconThemeDefinition).toConstantValue(definition);
        child.bind(PluginIconTheme).to(definition.id === 'material-icon-theme' ? MaterialThemeAdapter : PluginIconTheme).inSingletonScope();
        return child.get(PluginIconTheme);
    });
    rebind(ToolbarDefaultsFactory).toConstantValue(chefoToolbar);
    bind(ToolbarContribution).to(FindControl).inSingletonScope();
    bind(FrontendApplicationContribution).to(ChefoThemes).inSingletonScope();

    bind(TheiaIDEGettingStartedWidget).toSelf();
    bind(WidgetFactory).toDynamicValue(context => ({
        id: GettingStartedWidget.ID,
        createWidget: () => context.container.get<TheiaIDEGettingStartedWidget>(TheiaIDEGettingStartedWidget),
    })).inSingletonScope();
    if (isBound(AboutDialog)) {
        rebind(AboutDialog).to(TheiaIDEAboutDialog).inSingletonScope();
    } else {
        bind(AboutDialog).to(TheiaIDEAboutDialog).inSingletonScope();
    }

    bind(TheiaIDEContribution).toSelf().inSingletonScope();
    [CommandContribution, MenuContribution].forEach(serviceIdentifier =>
        bind(serviceIdentifier).toService(TheiaIDEContribution)
    );

    if (isBound(AIRegistryConfiguration)) {
        rebind(AIRegistryConfiguration).to(TheiaIDEAIRegistryConfiguration).inSingletonScope();
    } else {
        bind(AIRegistryConfiguration).to(TheiaIDEAIRegistryConfiguration).inSingletonScope();
    }
});
