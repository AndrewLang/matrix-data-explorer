import { ChangeDetectionStrategy, Component, HostListener, OnInit, inject } from '@angular/core';

import { CommandPalette } from '../../command-palette/command-palette';
import { AppHealthService } from '../../core/app-health.service';
import { SelectionStore } from '../../core/selection.store';
import { SettingsService } from '../../core/settings.service';
import { UiStore } from '../../core/ui.store';
import { WorkspaceStore } from '../../core/workspace.store';
import { SettingsDialog } from '../../settings/settings-dialog';
import { Splitter } from '../../ui/splitter/splitter';
import { Center } from '../center/center';
import { LeftPane } from '../left-pane/left-pane';
import { StatusBar } from '../status-bar/status-bar';
import { TopBar } from '../top-bar/top-bar';

@Component({
    selector: 'mtx-shell',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [TopBar, LeftPane, Center, StatusBar, SettingsDialog, CommandPalette, Splitter],
    templateUrl: './app-shell.html',
})
export class AppShell implements OnInit {
    private readonly health = inject(AppHealthService);
    private readonly settings = inject(SettingsService);
    private readonly workspace = inject(WorkspaceStore);
    private readonly selection = inject(SelectionStore);
    readonly ui = inject(UiStore);

    ngOnInit(): void {
        void this.health.refresh();
        void this.initialize();
    }

    private async initialize(): Promise<void> {
        const settings = await this.settings.load();
        if (settings.workspace.restoreTabs) {
            this.workspace.restore();
        }
    }

    @HostListener('document:keydown', ['$event'])
    onKeydown(event: KeyboardEvent): void {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p') {
            event.preventDefault();
            this.ui.togglePalette();
            return;
        }
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'w') {
            event.preventDefault();
            if (event.shiftKey) {
                this.closeAllTabs();
            } else {
                this.closeActiveTab();
            }
        }
    }

    private closeActiveTab(): void {
        const activeId = this.workspace.activeTabId();
        if (!activeId) {
            return;
        }
        this.workspace.closeTab(activeId);
        this.selection.clearTab(activeId);
    }

    private closeAllTabs(): void {
        this.workspace.closeAll();
        this.selection.clearAll();
    }

    @HostListener('document:contextmenu', ['$event'])
    onContextMenu(event: MouseEvent): void {
        event.preventDefault();
    }
}
