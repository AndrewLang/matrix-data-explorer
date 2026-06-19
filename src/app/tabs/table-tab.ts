import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';

import { DataSourceService } from '../core/data-source.service';
import { ExecutionStatusStore } from '../core/execution-status.store';
import { RowSelection, SelectionStore } from '../core/selection.store';
import { DataGrid } from '../data-grid/data-grid';
import { QueryResult } from '../models/query';
import { EmptyState } from '../ui/empty-state/empty-state';
import { TabComponentBase, TabKind } from './tab-component-base';

@Component({
    selector: 'mtx-table-tab',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DataGrid, EmptyState],
    host: { class: 'block h-full' },
    template: `
    @if (error()) {
      <mtx-empty-state glyph="exclamation-triangle" title="Query failed" [hint]="error()!" />
    } @else if (result()) {
      <mtx-data-grid
        [columns]="result()!.columns"
        [rows]="result()!.rows"
        [name]="tab().title"
        (rowSelected)="onRowSelected($event)"
      />
    } @else {
      <mtx-empty-state glyph="hourglass-split" title="Loading..." hint="Fetching rows." />
    }
  `,
})
export class TableTab extends TabComponentBase implements OnInit {
    readonly kind: TabKind = 'table';

    private readonly dataSource = inject(DataSourceService);
    private readonly selection = inject(SelectionStore);
    private readonly status = inject(ExecutionStatusStore);

    readonly result = signal<QueryResult | null>(null);
    readonly error = signal<string | null>(null);

    async ngOnInit(): Promise<void> {
        const descriptor = this.tab();
        if (!descriptor.sourceId || !descriptor.target) {
            return;
        }
        this.status.running(`Loading ${descriptor.target}...`);
        try {
            const result = await this.dataSource.previewTable(
                descriptor.sourceId,
                descriptor.target,
                500,
                descriptor.database,
            );
            this.result.set(result);
            this.status.success(
                `${result.stats.rowCount} rows in ${result.stats.elapsedMs} ms`,
            );
        } catch (error) {
            this.error.set(String(error));
            this.status.error(String(error));
        }
    }

    onRowSelected(selection: RowSelection): void {
        this.selection.select(this.tab().id, selection.columns, selection.rows, selection.index);
    }
}
