import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    inject,
    input,
    output,
    signal,
} from '@angular/core';

import { RowSelection } from '../core/selection.store';
import { ResultColumn } from '../models/query';
import { Icon } from '../ui/icon/icon';
import { ExportFormat, ExportService } from './export.service';

@Component({
    selector: 'app-data-grid',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    template: `
    <div class="toolbar">
      <span class="count">{{ filteredRows().length }} rows</span>
      <span class="spacer"></span>
      <button class="export" title="Export CSV" (click)="export('csv')">
        <app-icon name="filetype-csv" /> CSV
      </button>
      <button class="export" title="Export JSON" (click)="export('json')">
        <app-icon name="filetype-json" /> JSON
      </button>
      <input
        class="filter"
        type="text"
        placeholder="Filter rows…"
        [value]="filter()"
        (input)="setFilter($event)"
      />
    </div>

    <div class="grid">
      <table>
        <thead>
          <tr>
            <th class="row-number">#</th>
            @for (column of columns(); track column.name) {
              <th>
                <span class="col-name">{{ column.name }}</span>
                <span class="col-type">{{ column.dataType }}</span>
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of pageRows(); track $index) {
            <tr
              [class.selected]="absoluteIndex($index) === selectedIndex()"
              (click)="selectRow($index)"
            >
              <td class="row-number">{{ rowOffset() + $index + 1 }}</td>
              @for (cell of row; track $index) {
                <td [class.null]="cell === null">{{ format(cell) }}</td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>

    <div class="footer">
      <div class="pager">
        <button [disabled]="page() === 0" (click)="goTo(0)"><app-icon name="chevron-bar-left" /></button>
        <button [disabled]="page() === 0" (click)="goTo(page() - 1)"><app-icon name="chevron-left" /></button>
        <span class="page-label">Page {{ page() + 1 }} of {{ totalPages() }}</span>
        <button [disabled]="page() >= totalPages() - 1" (click)="goTo(page() + 1)"><app-icon name="chevron-right" /></button>
        <button [disabled]="page() >= totalPages() - 1" (click)="goTo(totalPages() - 1)"><app-icon name="chevron-bar-right" /></button>
      </div>
      <select class="page-size" [value]="pageSize()" (change)="setPageSize($event)">
        @for (size of pageSizes; track size) {
          <option [value]="size">{{ size }} rows</option>
        }
      </select>
      <span class="range">{{ rangeLabel() }}</span>
    </div>
  `,
    styleUrl: './data-grid.scss',
})
export class DataGrid {
    readonly columns = input.required<ResultColumn[]>();
    readonly rows = input.required<unknown[][]>();
    readonly name = input('result');
    readonly rowSelected = output<RowSelection>();

    private readonly exporter = inject(ExportService);

    readonly pageSizes = [50, 100, 200, 500];
    readonly filter = signal('');
    readonly page = signal(0);
    readonly pageSize = signal(50);
    readonly selectedIndex = signal<number | null>(null);

    readonly filteredRows = computed(() => {
        const term = this.filter().trim().toLowerCase();
        if (!term) {
            return this.rows();
        }
        return this.rows().filter((row) =>
            row.some((cell) => this.format(cell).toLowerCase().includes(term)),
        );
    });

    readonly totalPages = computed(() =>
        Math.max(1, Math.ceil(this.filteredRows().length / this.pageSize())),
    );
    readonly rowOffset = computed(() => this.page() * this.pageSize());
    readonly pageRows = computed(() =>
        this.filteredRows().slice(this.rowOffset(), this.rowOffset() + this.pageSize()),
    );
    readonly rangeLabel = computed(() => {
        const total = this.filteredRows().length;
        if (!total) {
            return '0 of 0';
        }
        const start = this.rowOffset() + 1;
        const end = Math.min(this.rowOffset() + this.pageSize(), total);
        return `${start}–${end} of ${total}`;
    });

    constructor() {
        effect(() => {
            this.rows();
            this.filter();
            this.page.set(0);
            this.selectedIndex.set(null);
        });
    }

    setFilter(event: Event): void {
        this.filter.set((event.target as HTMLInputElement).value);
    }

    export(format: ExportFormat): void {
        this.exporter.exportResult(format, this.name(), this.columns(), this.filteredRows());
    }

    setPageSize(event: Event): void {
        this.pageSize.set(Number((event.target as HTMLSelectElement).value));
        this.page.set(0);
    }

    goTo(page: number): void {
        this.page.set(Math.min(Math.max(0, page), this.totalPages() - 1));
    }

    absoluteIndex(pageRowIndex: number): number {
        return this.rowOffset() + pageRowIndex;
    }

    selectRow(pageRowIndex: number): void {
        const index = this.absoluteIndex(pageRowIndex);
        this.selectedIndex.set(index);
        this.rowSelected.emit({
            columns: this.columns(),
            rows: this.filteredRows(),
            index,
        });
    }

    format(value: unknown): string {
        if (value === null || value === undefined) {
            return 'NULL';
        }
        if (typeof value === 'object') {
            return JSON.stringify(value);
        }
        return String(value);
    }
}
