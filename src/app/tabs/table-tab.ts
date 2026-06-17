import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';

import { DataSourceService } from '../core/data-source.service';
import { RowSelection, SelectionStore } from '../core/selection.store';
import { DataGrid } from '../data-grid/data-grid';
import { QueryResult } from '../models/query';
import { EmptyState } from '../ui/empty-state/empty-state';
import { TabComponentBase, TabKind } from './tab-component-base';

@Component({
    selector: 'app-table-tab',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DataGrid, EmptyState],
    template: `
    @if (error()) {
      <app-empty-state glyph="⚠" title="Query failed" [hint]="error()!" />
    } @else if (result()) {
      <app-data-grid
        [columns]="result()!.columns"
        [rows]="result()!.rows"
        (rowSelected)="onRowSelected($event)"
      />
    } @else {
      <app-empty-state glyph="⏳" title="Loading…" hint="Fetching rows." />
    }
  `,
    styles: [
        `
      :host {
        display: block;
        height: 100%;
      }
    `,
    ],
})
export class TableTab extends TabComponentBase implements OnInit {
    readonly kind: TabKind = 'table';

    private readonly dataSource = inject(DataSourceService);
    private readonly selection = inject(SelectionStore);

    readonly result = signal<QueryResult | null>(null);
    readonly error = signal<string | null>(null);

    async ngOnInit(): Promise<void> {
        const descriptor = this.tab();
        if (!descriptor.sourceId || !descriptor.target) {
            return;
        }
        try {
            const result = await this.dataSource.execute(
                descriptor.sourceId,
                `SELECT * FROM ${descriptor.target} LIMIT 500`,
            );
            this.result.set(result);
        } catch (error) {
            this.error.set(String(error));
        }
    }

    onRowSelected(selection: RowSelection): void {
        this.selection.select(selection.columns, selection.rows, selection.index);
    }
}
