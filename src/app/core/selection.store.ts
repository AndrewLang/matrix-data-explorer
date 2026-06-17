import { Injectable, computed, signal } from '@angular/core';

import { ResultColumn } from '../models/query';

export interface RowSelection {
    columns: ResultColumn[];
    rows: unknown[][];
    index: number;
}

@Injectable({ providedIn: 'root' })
export class SelectionStore {
    private readonly state = signal<RowSelection | null>(null);

    readonly selection = this.state.asReadonly();
    readonly current = computed(() => {
        const selection = this.state();
        return selection ? selection.rows[selection.index] ?? null : null;
    });

    select(columns: ResultColumn[], rows: unknown[][], index: number): void {
        this.state.set({ columns, rows, index });
    }

    move(delta: number): void {
        const selection = this.state();
        if (!selection) {
            return;
        }
        const index = selection.index + delta;
        if (index < 0 || index >= selection.rows.length) {
            return;
        }
        this.state.set({ ...selection, index });
    }

    clear(): void {
        this.state.set(null);
    }
}
