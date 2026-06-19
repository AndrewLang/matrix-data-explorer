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
import { ContextMenu, ContextMenuItem } from '../ui/context-menu/context-menu';
import { Icon } from '../ui/icon/icon';
import { Select, SelectOption, SelectValue } from '../ui/select/select';
import { ExportFormat, ExportService } from './export.service';

type GridEntry =
    | { kind: 'group'; label: string; count: number }
    | { kind: 'row'; row: unknown[]; index: number };

@Component({
    selector: 'mtx-data-grid',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon, Select, ContextMenu],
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
    readonly groupByIndex = signal<number | null>(null);
    readonly menuOpen = signal(false);
    readonly menuX = signal(0);
    readonly menuY = signal(0);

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
    readonly pageEntries = computed<GridEntry[]>(() => {
        const groupIndex = this.groupByIndex();
        if (groupIndex === null) {
            return this.pageRows().map((row, offset) => ({
                kind: 'row',
                row,
                index: this.rowOffset() + offset,
            }));
        }

        const sortedRows = this.filteredRows()
            .map((row, index) => ({ row, index, key: this.format(row[groupIndex]) }))
            .sort((a, b) => a.key.localeCompare(b.key) || a.index - b.index);
        const pageRows = sortedRows.slice(this.rowOffset(), this.rowOffset() + this.pageSize());
        const entries: GridEntry[] = [];
        let currentKey: string | null = null;
        for (const item of pageRows) {
            if (item.key !== currentKey) {
                currentKey = item.key;
                entries.push({
                    kind: 'group',
                    label: item.key,
                    count: sortedRows.filter((row) => row.key === item.key).length,
                });
            }
            entries.push({ kind: 'row', row: item.row, index: item.index });
        }
        return entries;
    });
    readonly menuItems = computed<ContextMenuItem[]>(() => [
        ...this.columns().map((column, index) => ({
            id: `group:${index}`,
            label: `Group by ${column.name}`,
            icon: this.groupByIndex() === index ? 'check2' : 'diagram-3',
        })),
        { id: 'group:clear', label: 'Clear grouping', icon: 'x-circle' },
    ]);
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
            this.groupByIndex();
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

    openMenu(event: MouseEvent): void {
        const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
        this.menuX.set(rect.right - 180);
        this.menuY.set(rect.bottom + 4);
        this.menuOpen.set(true);
    }

    chooseMenu(id: string): void {
        this.menuOpen.set(false);
        if (id === 'group:clear') {
            this.groupByIndex.set(null);
            return;
        }
        if (id.startsWith('group:')) {
            this.groupByIndex.set(Number(id.slice('group:'.length)));
        }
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

    selectRow(index: number): void {
        this.selectedIndex.set(index);
        this.rowSelected.emit({
            columns: this.columns(),
            rows: this.filteredRows(),
            index,
        });
    }

    toggleInspector(index: number): void {
        this.selectRow(index);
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
