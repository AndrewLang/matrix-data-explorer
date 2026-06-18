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
    selector: 'app-center',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [EmptyState, TableTab, QueryTab, Icon, Splitter, RightPane],
    host: { class: 'flex flex-1 min-w-0 min-h-0' },
    template: `
    <main class="flex flex-col flex-1 min-w-0 bg-canvas">
      <div class="flex items-stretch h-9 border-b border-border bg-surface overflow-x-auto">
        @for (tab of tabs(); track tab.id) {
          <div
            class="group flex items-center gap-2 h-full px-3 border-t-2 border-r border-r-border text-xs cursor-pointer whitespace-nowrap hover:bg-hover"
            [class.border-t-transparent]="tab.id !== activeId()"
            [class.text-muted]="tab.id !== activeId()"
            [class.border-t-accent]="tab.id === activeId()"
            [class.bg-canvas]="tab.id === activeId()"
            [class.text-ink]="tab.id === activeId()"
            (click)="activate(tab.id)"
          >
            <app-icon class="text-muted" [name]="tab.glyph" />
            <span>{{ tab.title }}</span>
            <button
              class="border-none bg-transparent text-faint cursor-pointer text-[11px] hover:text-ink"
              title="Close"
              (click)="close(tab.id, $event)"
            >
              <app-icon name="x" />
            </button>
          </div>
        }
        @if (tabs().length) {
          <button
            class="self-center ml-1 h-6 min-w-6 border-none bg-transparent text-muted cursor-pointer rounded-md hover:bg-hover hover:text-ink"
            title="New query"
            (click)="newQuery()"
          >
            <app-icon name="plus-lg" />
          </button>
          <span class="flex-1"></span>
          <button
            class="self-center mr-1 h-6 min-w-6 border-none bg-transparent cursor-pointer rounded-md hover:bg-hover hover:text-ink"
            [class.text-accent]="!ui.rightPaneCollapsed()"
            [class.text-muted]="ui.rightPaneCollapsed()"
            [title]="ui.rightPaneCollapsed() ? 'Show row details' : 'Hide row details'"
            (click)="ui.toggleRightPane()"
          >
            <app-icon name="layout-sidebar-inset-reverse" />
          </button>
        } @else {
          <span class="self-center px-3 text-faint text-xs">No open tabs</span>
        }
      </div>
      <div class="flex flex-1 min-h-0">
        <div class="relative flex flex-1 min-w-0 min-h-0">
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
        @if (tabs().length && !ui.rightPaneCollapsed()) {
          <app-splitter (resize)="ui.resizeRight(-$event)" />
          <app-right-pane [style.flexBasis.px]="ui.rightPaneWidth()" />
        }
      </div>
    </main>
  `,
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
