import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { SelectionStore } from '../../core/selection.store';
import { UiStore } from '../../core/ui.store';
import { WorkspaceStore } from '../../core/workspace.store';
import { QueryTab } from '../../tabs/query-tab';
import { TableTab } from '../../tabs/table-tab';
import { EmptyState } from '../../ui/empty-state/empty-state';
import { Icon } from '../../ui/icon/icon';
import { Splitter } from '../../ui/splitter/splitter';
import { RightPane } from '../right-pane/right-pane';

@Component({
    selector: 'mtx-center',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [EmptyState, TableTab, QueryTab, Icon, Splitter, RightPane],
    host: { class: 'flex flex-1 min-w-0 min-h-0' },
    templateUrl: './center.html',
})
export class Center {
    private readonly workspace = inject(WorkspaceStore);
    private readonly selection = inject(SelectionStore);
    readonly ui = inject(UiStore);

    readonly tabs = this.workspace.tabs;
    readonly activeId = this.workspace.activeTabId;

    activate(id: string): void {
        this.workspace.setActive(id);
    }

    close(id: string, event: Event): void {
        event.stopPropagation();
        this.workspace.closeTab(id);
        this.selection.clearTab(id);
    }

    newQuery(): void {
        const source = this.workspace.activeTab()?.sourceId;
        if (source) {
            this.workspace.openQuery(source, 'Query');
        }
    }
}
