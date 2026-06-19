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
import { UiStore } from '../core/ui.store';
import { ResultColumn } from '../models/query';
import { Icon } from '../ui/icon/icon';
import { Select, SelectOption, SelectValue } from '../ui/select/select';
import { ExportFormat, ExportService } from './export.service';

@Component({
    selector: 'mtx-data-grid',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon, Select],
    templateUrl: './data-grid.html',
    host: { class: 'flex flex-col h-full min-h-0' },
})
export class DataGrid {
    readonly columns = input.required<ResultColumn[]>();
    readonly rows = input.required<unknown[][]>();
    readonly name = input('result');
    readonly rowSelected = output<RowSelection>();

    private readonly exporter = inject(ExportService);
    private readonly ui = inject(UiStore);

    readonly pageSizes = [50, 100, 200, 500];
    readonly pageSizeOptions: SelectOption[] = this.pageSizes.map((size) => ({
        label: `${size} rows`,
        value: size,
    }));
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
        return `${start}-${end} of ${total}`;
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

    setPageSize(value: SelectValue): void {
        this.pageSize.set(Number(value));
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

    toggleInspector(pageRowIndex: number): void {
        this.selectRow(pageRowIndex);
        this.ui.toggleRightPane();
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
