import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { WorkspaceStore } from '../../core/workspace.store';
import { QueryTab } from '../../tabs/query-tab';
import { TableTab } from '../../tabs/table-tab';
import { EmptyState } from '../../ui/empty-state/empty-state';
import { Icon } from '../../ui/icon/icon';

@Component({
    selector: 'app-center',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [EmptyState, TableTab, QueryTab, Icon],
    template: `
    <main class="center">
      <div class="tab-strip">
        @for (tab of tabs(); track tab.id) {
          <div class="tab" [class.active]="tab.id === activeId()" (click)="activate(tab.id)">
            <app-icon class="glyph" [name]="tab.glyph" />
            <span class="tab-title">{{ tab.title }}</span>
            <button class="close" title="Close" (click)="close(tab.id, $event)">
              <app-icon name="x" />
            </button>
          </div>
        }
        @if (tabs().length) {
          <button class="new-tab" title="New query" (click)="newQuery()">
            <app-icon name="plus-lg" />
          </button>
        } @else {
          <span class="placeholder">No open tabs</span>
        }
      </div>
      <div class="content">
        @if (!tabs().length) {
          <app-empty-state
            glyph="lightning-charge"
            title="Nothing open"
            hint="Open a table or start a query to begin."
          />
        }
        @for (tab of tabs(); track tab.id) {
          <div class="tab-host" [hidden]="tab.id !== activeId()">
            @switch (tab.kind) {
              @case ('table') {
                <app-table-tab [tab]="tab" />
              }
              @case ('query') {
                <app-query-tab [tab]="tab" />
              }
            }
          </div>
        }
      </div>
    </main>
  `,
    styleUrl: './center.scss',
})
export class Center {
    private readonly workspace = inject(WorkspaceStore);

    readonly tabs = this.workspace.tabs;
    readonly activeId = this.workspace.activeTabId;

    activate(id: string): void {
        this.workspace.setActive(id);
    }

    close(id: string, event: Event): void {
        event.stopPropagation();
        this.workspace.closeTab(id);
    }

    newQuery(): void {
        const source = this.workspace.activeTab()?.sourceId;
        if (source) {
            this.workspace.openQuery(source, 'Query');
        }
    }
}
