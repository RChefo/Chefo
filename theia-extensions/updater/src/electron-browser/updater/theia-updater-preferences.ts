/********************************************************************************
 * Copyright (C) 2020 EclipseSource and others.
 *
 * This program and the accompanying materials are made available under the
 * terms of the MIT License, which is available in the project root.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { PreferenceSchema, PreferenceScope } from '@theia/core';
import { FrontendApplicationConfigProvider } from '@theia/core/lib/browser/frontend-application-config-provider';

const DEFAULT_UPDATE_CHANNELS = ['stable', 'preview'];

function getAvailableUpdateChannels(): string[] {
    try {
        const config = FrontendApplicationConfigProvider.get() as Record<string, unknown>;
        return (config['availableUpdateChannels'] as string[]) ?? DEFAULT_UPDATE_CHANNELS;
    } catch {
        return DEFAULT_UPDATE_CHANNELS;
    }
}

export const theiaUpdaterPreferenceSchema: PreferenceSchema = {
    'properties': {
        'updates.checkForUpdates': {
            type: 'boolean',
            description: 'Automatically check for updates.',
            default: false,
            scope: PreferenceScope.User
        },
        'updates.autoInstall': {
            type: 'boolean',
            description: 'Download automatic Windows updates in the background and install them when Chefo exits. Requires automatic checks.',
            default: true,
            scope: PreferenceScope.User
        },
        'updates.checkInterval': {
            type: 'integer',
            minimum: 1,
            maximum: 10080,
            description: 'Interval in minutes between automatic update checks.',
            default: 60,
            scope: PreferenceScope.User
        },
        'updates.channel': {
            type: 'string',
            enum: getAvailableUpdateChannels(),
            description: 'Channel to use for updates.',
            default: getAvailableUpdateChannels()[0] ?? '',
            scope: PreferenceScope.User
        },
    }
};
