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
    host: { class: 'flex flex-1 min-w-0 min-h-0' },
    template: `
    <main class="flex flex-col flex-1 min-w-0 bg-canvas">
      <div class="flex items-center gap-1 h-9 px-2 border-b border-border bg-surface overflow-x-auto">
        @for (tab of tabs(); track tab.id) {
          <div
            class="flex items-center gap-2 h-7 px-2 border rounded-md text-xs cursor-pointer whitespace-nowrap hover:bg-hover"
            [class.border-transparent]="tab.id !== activeId()"
            [class.text-muted]="tab.id !== activeId()"
            [class.bg-panel]="tab.id === activeId()"
            [class.border-border]="tab.id === activeId()"
            [class.text-ink]="tab.id === activeId()"
            (click)="activate(tab.id)"
          >
            <app-icon [name]="tab.glyph" />
            <span>{{ tab.title }}</span>
            <button
              class="border-none bg-transparent text-faint cursor-pointer text-[11px] hover:text-danger"
              title="Close"
              (click)="close(tab.id, $event)"
            >
              <app-icon name="x" />
            </button>
          </div>
        }
        @if (tabs().length) {
          <button
            class="h-6 min-w-6 border-none bg-transparent text-muted cursor-pointer rounded-md hover:bg-hover hover:text-ink"
            title="New query"
            (click)="newQuery()"
          >
            <app-icon name="plus-lg" />
          </button>
        } @else {
          <span class="text-faint text-xs">No open tabs</span>
        }
      </div>
      <div class="relative flex flex-1 min-h-0">
        @if (!tabs().length) {
          <app-empty-state
            glyph="lightning-charge"
            title="Nothing open"
            hint="Open a table or start a query to begin."
          />
        }
        @for (tab of tabs(); track tab.id) {
          <div class="flex-1 min-h-0 min-w-0" [hidden]="tab.id !== activeId()">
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
