// SPDX-License-Identifier: MIT
import { IconThemeService } from '@theia/core/lib/browser/icon-theme-service';
import { URIIconReference } from '@theia/core/lib/browser/label-provider';
import { WorkspaceBreadcrumbsContribution } from '@theia/workspace/lib/browser/workspace-breadcrumbs-contribution';
import { inject, injectable } from '@theia/core/shared/inversify';
import URI from '@theia/core/lib/common/uri';
import { RecursivePartial } from '@theia/core/lib/common/types';
import { PluginIconTheme, PluginIconsAssociation } from '@theia/plugin-ext/lib/main/browser/plugin-icon-theme-service';

type Accept = (definition: string, ...classes: string[]) => void;
type Named = Record<string, string | undefined>;
type Associations = RecursivePartial<PluginIconsAssociation> & { rootFolderNames?: Named; rootFolderNamesExpanded?: Named };

// Keep Theia's VS Code icon theme loader, file watcher, CSS and label service.
// Material uses parent-qualified mappings and root-specific rules missing in 1.78.
@injectable()
export class MaterialThemeAdapter extends PluginIconTheme {
    protected override escapeCSS(value: string): string {
        // Preserve distinct names such as .github, _github and -github.
        return value.toLowerCase().replace(/[^a-z0-9-]/gu, c => '_' + c.codePointAt(0)!.toString(16) + '_');
    }

    private parentClass(parent: string): string {
        return 'chefo-icon-parent-' + this.escapeCSS(parent);
    }

    protected override collectSelectors(associations: Associations, accept: Accept) {
        // An exact basename outranks an extension or a language, even without a suffix.
        const info = super.collectSelectors(associations, (definition, ...classes) => {
            if (classes[0]?.endsWith('-file-name-icon')) { classes.push(this.fileIcon); }
            accept(definition, ...classes);
        });
        const scoped = (map: Named | undefined, kind: 'file' | 'folder' | 'expanded') => {
            for (const [name, id] of Object.entries(map || {})) {
                const slash = name.lastIndexOf('/');
                if (!id || slash < 0) { continue; }
                const parent = this.parentClass(name.substring(0, slash));
                const leaf = name.substring(slash + 1);
                if (kind === 'file') {
                    accept(id, ...this.fileNameIcon(leaf), this.fileIcon, this.fileIcon, parent);
                } else if (kind === 'expanded') {
                    accept(id, this.expandedFolderNameIcon(leaf), this.folderExpandedIcon, parent);
                } else {
                    accept(id, this.folderNameIcon(leaf), this.folderIcon, parent);
                }
            }
        };
        scoped(associations.fileNames, 'file');
        scoped(associations.folderNames, 'folder');
        scoped(associations.folderNamesExpanded, 'expanded');
        for (const [name, id] of Object.entries(associations.rootFolderNames || {})) {
            if (id) { accept(id, this.rootFolderIcon, this.folderNameIcon(name)); }
        }
        for (const [name, id] of Object.entries(associations.rootFolderNamesExpanded || {})) {
            if (id) { accept(id, this.rootFolderExpandedIcon, this.expandedFolderNameIcon(name)); }
        }
        return info;
    }

    protected override getClassNames(element: Parameters<PluginIconTheme['getIcon']>[0]): string[] {
        const classes = super.getClassNames(element);
        const uri = element instanceof URI ? element : 'fileStat' in element ? element.fileStat.resource :
            'resource' in element ? element.resource : element.uri;
        if (uri) { classes.push(this.parentClass(uri.parent.path.base)); }
        return classes;
    }
}

@injectable()
export class MaterialBreadcrumbs extends WorkspaceBreadcrumbsContribution {
    @inject(IconThemeService) protected readonly themes: IconThemeService;

    override getIconClassCreator(file: URI): ReturnType<WorkspaceBreadcrumbsContribution['getIconClassCreator']> {
        const original = super.getIconClassCreator(file);
        if (this.themes.current !== 'material-icon-theme') { return original; }
        return (location, index) => {
            const standard = original(location, index);
            if (standard) { return standard; }
            const folder = this.labelProvider.getIcon(URIIconReference.create('folder', location));
            return folder ? folder + ' file-icon' : '';
        };
    }
}
