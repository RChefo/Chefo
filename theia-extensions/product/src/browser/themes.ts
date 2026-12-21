// SPDX-License-Identifier: MIT
import { injectable, inject } from '@theia/core/shared/inversify';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { MonacoThemingService } from '@theia/monaco/lib/browser/monaco-theming-service';

function palette(light: boolean) {
    const tone = (dark: string, day: string) => light ? day : dark;
    const page = tone('#1b1c21', '#fffdf8');
    const edge = tone('#141519', '#f0ece4');
    const panel = tone('#18191e', '#f8f5ee');
    const raised = tone('#25262d', '#ffffff');
    const line = tone('#34353d', '#dad5cc');
    const text = tone('#f0eee9', '#302d2c');
    const muted = tone('#b2b2bf', '#655f59');
    const accent = tone('#ff9a69', '#a53d18');
    const selection = tone('#49332e', '#f9dfcd');
    const hover = tone('#303139', '#ebe6de');
    const colors: Record<string, string> = {};
    function set(value: string, keys: string): void {
        for (const key of keys.split(' ')) { colors[key] = value; }
    }
    set(tone('#70351f', '#f9dfcd'), 'statusBar.debuggingBackground');
    set(text, 'statusBar.debuggingForeground');
    set(accent, 'statusBar.debuggingBorder');
    set(page, 'editor.background terminal.background panel.background tab.activeBackground settings.dropdownBackground');
    set(edge, 'titleBar.activeBackground titleBar.inactiveBackground activityBar.background statusBar.background statusBar.noFolderBackground');
    set(panel, 'sideBar.background sideBarSectionHeader.background editorGroupHeader.tabsBackground tab.inactiveBackground');
    set(raised, 'editorWidget.background editorHoverWidget.background input.background dropdown.background menu.background quickInput.background notifications.background');
    set(line, 'panel.border sideBar.border sideBarSectionHeader.border tab.border titleBar.border statusBar.border editorGroup.border menu.border widget.border dropdown.border input.border activityBar.border');
    set(muted, 'activityBar.inactiveForeground tab.inactiveForeground descriptionForeground titleBar.inactiveForeground statusBar.foreground statusBar.noFolderForeground panelTitle.inactiveForeground');
    set(text, 'foreground input.foreground inputOption.activeForeground icon.foreground editor.foreground terminal.foreground titleBar.activeForeground sideBar.foreground sideBarTitle.foreground menu.foreground tab.activeForeground list.activeSelectionForeground list.inactiveSelectionForeground menu.selectionForeground quickInput.foreground dropdown.foreground settings.headerForeground');
    set(accent, 'inputOption.activeBorder focusBorder progressBar.background button.background badge.background activityBarBadge.background activityBar.foreground activityBar.activeBorder panelTitle.activeBorder panelTitle.activeForeground editorCursor.foreground editorLineNumber.activeForeground textLink.foreground textLink.activeForeground extensionButton.prominentBackground tab.activeBorder list.highlightForeground');
    set(tone('#241b18', '#ffffff'), 'button.foreground badge.foreground activityBarBadge.foreground extensionButton.prominentForeground');
    set(tone('#ffb188', '#89310e'), 'button.hoverBackground extensionButton.prominentHoverBackground');
    set(hover, 'list.hoverBackground list.inactiveSelectionBackground toolbar.hoverBackground editor.lineHighlightBackground button.secondaryBackground');
    set(text, 'button.secondaryForeground quickInputList.focusForeground');
    set(selection, 'activityBar.activeBackground list.activeSelectionBackground list.focusBackground menu.selectionBackground quickInputList.focusBackground');
    set(tone('#775037a6', '#efbc94a0'), 'editor.selectionBackground terminal.selectionBackground');
    set(tone('#898997', '#786e62'), 'editorLineNumber.foreground');
    set(tone('#95d8b2', '#17693d'), 'gitDecoration.addedResourceForeground gitDecoration.untrackedResourceForeground');
    set(tone('#ffd086', '#885600'), 'gitDecoration.modifiedResourceForeground');
    set(tone('#ff898a', '#ae243b'), 'errorForeground gitDecoration.deletedResourceForeground');

    const token = (scope: string, foreground: string, fontStyle = '') => ({ scope, settings: { foreground, fontStyle } });
    return { colors, tokenColors: [
        token('comment, punctuation.definition.comment', tone('#989aa9', '#746a64'), 'italic'),
        token('keyword, storage, storage.type, entity.name.tag', accent),
        token('string, string.template, string.quoted', tone('#aedeb5', '#23663a')),
        token('constant, constant.numeric, variable.language', tone('#e3b9ff', '#8148a5')),
        token('entity.name.function, support.function, meta.function-call', tone('#ffcf86', '#80530a')),
        token('entity.name.type, entity.name.class, support.type, support.class', tone('#90d4e4', '#006174')),
        token('variable.parameter, entity.other.attribute-name', tone('#edbaa1', '#8e4229')),
        token('markup.heading', accent, 'bold'),
        token('invalid', tone('#ff898a', '#ae243b'))
    ] };
}

@injectable()
export class ChefoThemes implements FrontendApplicationContribution {
    @inject(MonacoThemingService) protected readonly monaco: MonacoThemingService;

    initialize(): void {
        this.monaco.registerParsedTheme({ id: 'chefo-ember', label: 'Chefo Ember', uiTheme: 'vs-dark', json: palette(false) });
        this.monaco.registerParsedTheme({ id: 'chefo-flour', label: 'Chefo Flour', uiTheme: 'vs', json: palette(true) });
    }
}
