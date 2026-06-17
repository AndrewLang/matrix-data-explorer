import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { DataSourceService } from '../core/data-source.service';
import { RowSelection, SelectionStore } from '../core/selection.store';
import { DataGrid } from '../data-grid/data-grid';
import { QueryResult } from '../models/query';
import { SqlEditor } from '../query-editor/sql-editor';
import { EmptyState } from '../ui/empty-state/empty-state';
import { TabComponentBase, TabKind } from './tab-component-base';

type ResultPanel = 'results' | 'messages';

@Component({
    selector: 'app-query-tab',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [SqlEditor, DataGrid, EmptyState],
    template: `
    <div class="query-tab">
      <div class="toolbar">
        <button class="run" [disabled]="running()" (click)="run()">▶ Run</button>
        <span class="spacer"></span>
        @if (stats()) {
          <span class="stats">{{ stats() }}</span>
        }
      </div>

      <div class="editor">
        <app-sql-editor [(value)]="sql" />
      </div>

      <div class="panel">
        <div class="panel-tabs">
          <button [class.active]="panel() === 'results'" (click)="panel.set('results')">
            RESULTS
          </button>
          <button [class.active]="panel() === 'messages'" (click)="panel.set('messages')">
            MESSAGES
          </button>
        </div>
        <div class="panel-body">
          @if (panel() === 'results') {
            @if (result()) {
              <app-data-grid
                [columns]="result()!.columns"
                [rows]="result()!.rows"
                (rowSelected)="onRowSelected($event)"
              />
            } @else {
              <app-empty-state glyph="⚡" title="No results" hint="Run a query to see rows." />
            }
          } @else {
            <pre class="messages">{{ message() }}</pre>
          }
        </div>
      </div>
    </div>
  `,
    styleUrl: './query-tab.scss',
})
export class QueryTab extends TabComponentBase {
    readonly kind: TabKind = 'query';

    private readonly dataSource = inject(DataSourceService);
    private readonly selection = inject(SelectionStore);

    readonly sql = signal('SELECT 1;');
    readonly result = signal<QueryResult | null>(null);
    readonly message = signal('Ready.');
    readonly stats = signal('');
    readonly panel = signal<ResultPanel>('results');
    readonly running = signal(false);

    async run(): Promise<void> {
        const descriptor = this.tab();
        if (!descriptor.sourceId) {
            return;
        }
        this.running.set(true);
        try {
            const result = await this.dataSource.execute(descriptor.sourceId, this.sql());
            this.result.set(result);
            this.stats.set(
                `${result.stats.rowCount} rows in ${result.stats.elapsedMs} ms`,
            );
            this.message.set(`Query completed in ${result.stats.elapsedMs} ms.`);
            this.panel.set('results');
        } catch (error) {
            this.message.set(String(error));
            this.stats.set('Failed');
            this.panel.set('messages');
        } finally {
            this.running.set(false);
        }
    }

    onRowSelected(selection: RowSelection): void {
        this.selection.select(selection.columns, selection.rows, selection.index);
    }
}
