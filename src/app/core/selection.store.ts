import { Injectable, computed, inject, signal } from '@angular/core';

import { ResultColumn } from '../models/query';
import { WorkspaceStore } from './workspace.store';

export interface RowSelection {
    columns: ResultColumn[];
    rows: unknown[][];
    index: number;
}

@Injectable({ providedIn: 'root' })
export class SelectionStore {
    private readonly workspace = inject(WorkspaceStore);
    private readonly state = signal<Record<string, RowSelection>>({});

    readonly selection = computed(() => {
        const tabId = this.workspace.activeTabId();
        return tabId ? this.state()[tabId] ?? null : null;
    });
    readonly current = computed(() => {
        const selection = this.selection();
        return selection ? selection.rows[selection.index] ?? null : null;
    });

    select(tabId: string, columns: ResultColumn[], rows: unknown[][], index: number): void {
        this.state.update((map) => ({ ...map, [tabId]: { columns, rows, index } }));
    }

    move(delta: number): void {
        const tabId = this.workspace.activeTabId();
        if (!tabId) {
            return;
        }
        const selection = this.state()[tabId];
        if (!selection) {
            return;
        }
        const index = selection.index + delta;
        if (index < 0 || index >= selection.rows.length) {
            return;
        }
        this.state.update((map) => ({ ...map, [tabId]: { ...selection, index } }));
    }

    clearTab(tabId: string): void {
        this.state.update((map) => {
            const next = { ...map };
            delete next[tabId];
            return next;
        });
    }

    clearAll(): void {
        this.state.set({});
    }
}
