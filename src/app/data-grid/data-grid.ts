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
    selector: 'mtx-data-grid',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    template: `
    <div class="flex items-center gap-3 py-2 px-3 border-b border-border">
      <span class="text-xs text-muted">{{ filteredRows().length }} rows</span>
      <span class="flex-1"></span>
      <button class="inline-flex items-center gap-1 h-[26px] px-2 bg-field border border-border rounded-md text-muted cursor-pointer text-xs hover:text-ink hover:border-border-strong" title="Export CSV" (click)="export('csv')">
        <mtx-icon name="filetype-csv" /> CSV
      </button>
      <button class="inline-flex items-center gap-1 h-[26px] px-2 bg-field border border-border rounded-md text-muted cursor-pointer text-xs hover:text-ink hover:border-border-strong" title="Export JSON" (click)="export('json')">
        <mtx-icon name="filetype-json" /> JSON
      </button>
      <input
        class="h-[26px] w-[220px] px-2 bg-field border border-border rounded-md text-ink outline-none"
        type="text"
        placeholder="Filter rows…"
        [value]="filter()"
        (input)="setFilter($event)"
      />
    </div>

    <div class="flex-1 min-h-0 overflow-auto">
      <table class="border-collapse w-full text-xs">
        <thead>
          <tr>
            <th class="sticky top-0 z-[1] w-16 max-w-16 py-1.5 px-2.5 bg-surface border-b border-border-strong border-r border-border text-faint text-right select-none">#</th>
            @for (column of columns(); track column.name) {
              <th class="sticky top-0 z-[1] text-left py-1.5 px-2.5 bg-surface border-b border-border-strong border-r border-border whitespace-nowrap">
                <span class="block text-ink font-semibold">{{ column.name }}</span>
                <span class="block text-faint text-[10px]">{{ column.dataType }}</span>
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of pageRows(); track $index) {
            <tr
              class="grid-row cursor-pointer"
              [class.is-selected]="absoluteIndex($index) === selectedIndex()"
              (click)="selectRow($index)"
            >
              <td class="w-16 max-w-16 py-1.5 px-2.5 border-b border-border border-r border-border text-faint text-right bg-surface select-none whitespace-nowrap overflow-hidden text-ellipsis">{{ rowOffset() + $index + 1 }}</td>
              @for (cell of row; track $index) {
                <td
                  class="py-1.5 px-2.5 border-b border-border border-r border-border whitespace-nowrap max-w-[360px] overflow-hidden text-ellipsis font-mono"
                  [class.text-null]="cell === null"
                  [class.italic]="cell === null"
                >{{ format(cell) }}</td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>

    <div class="flex items-center gap-3 py-2 px-3 border-t border-border">
      <div class="flex items-center gap-1">
        <button class="h-6 min-w-6 border border-border bg-field text-ink rounded-md cursor-pointer disabled:opacity-40 disabled:cursor-default" [disabled]="page() === 0" (click)="goTo(0)"><mtx-icon name="chevron-bar-left" /></button>
        <button class="h-6 min-w-6 border border-border bg-field text-ink rounded-md cursor-pointer disabled:opacity-40 disabled:cursor-default" [disabled]="page() === 0" (click)="goTo(page() - 1)"><mtx-icon name="chevron-left" /></button>
        <span class="text-xs text-muted px-2">Page {{ page() + 1 }} of {{ totalPages() }}</span>
        <button class="h-6 min-w-6 border border-border bg-field text-ink rounded-md cursor-pointer disabled:opacity-40 disabled:cursor-default" [disabled]="page() >= totalPages() - 1" (click)="goTo(page() + 1)"><mtx-icon name="chevron-right" /></button>
        <button class="h-6 min-w-6 border border-border bg-field text-ink rounded-md cursor-pointer disabled:opacity-40 disabled:cursor-default" [disabled]="page() >= totalPages() - 1" (click)="goTo(totalPages() - 1)"><mtx-icon name="chevron-bar-right" /></button>
      </div>
      <select class="h-6 bg-field border border-border rounded-md text-ink" [value]="pageSize()" (change)="setPageSize($event)">
        @for (size of pageSizes; track size) {
          <option [value]="size">{{ size }} rows</option>
        }
      </select>
      <span class="ml-auto text-xs text-muted">{{ rangeLabel() }}</span>
    </div>
  `,
    host: { class: 'flex flex-col h-full min-h-0' },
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
