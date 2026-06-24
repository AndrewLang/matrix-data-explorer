import { Injectable, computed, signal } from '@angular/core';

import { TabDescriptor } from '../tabs/tab-component-base';

interface WorkspaceSnapshot {
    tabs: TabDescriptor[];
    active: string | null;
}

@Injectable({ providedIn: 'root' })
export class WorkspaceStore {
    private readonly storageKey = 'mde.workspace.session';
    private readonly tabState = signal<TabDescriptor[]>([]);
    private readonly activeState = signal<string | null>(null);

    readonly tabs = this.tabState.asReadonly();
    readonly activeTabId = this.activeState.asReadonly();
    readonly activeTab = computed(() =>
        this.tabState().find((tab) => tab.id === this.activeState()) ?? null,
    );

    openTable(sourceId: string, target: string, title: string, database?: string): void {
        const existing = this.tabState().find(
            (tab) =>
                tab.kind === 'table' &&
                tab.sourceId === sourceId &&
                tab.target === target &&
                tab.database === database,
        );
        if (existing) {
            this.activeState.set(existing.id);
            return;
        }
        this.addTab({
            id: this.nextId(),
            kind: 'table',
            title,
            glyph: 'table',
            sourceId,
            target,
            database,
        });
    }

    openQuery(sourceId: string, title: string, script?: string, savedQueryId?: string): void {
        if (savedQueryId) {
            const existing = this.tabState().find(
                (tab) => tab.kind === 'query' && tab.savedQueryId === savedQueryId,
            );
            if (existing) {
                this.activeState.set(existing.id);
                this.persist();
                return;
            }
        }
        this.addTab({
            id: this.nextId(),
            kind: 'query',
            title,
            glyph: 'lightning-charge-fill',
            sourceId,
            script,
            savedQueryId,
        });
    }

    closeTab(id: string): void {
        const remaining = this.tabState().filter((tab) => tab.id !== id);
        this.tabState.set(remaining);
        if (this.activeState() === id) {
            this.activeState.set(remaining.length ? remaining[remaining.length - 1].id : null);
        }
        this.persist();
    }

    updateTab(id: string, patch: Partial<TabDescriptor>): void {
        this.tabState.update((tabs) =>
            tabs.map((tab) => (tab.id === id ? { ...tab, ...patch } : tab)),
        );
        this.persist();
    }
    closeAll(): void {
        this.tabState.set([]);
        this.activeState.set(null);
        this.persist();
    }

    setActive(id: string): void {
        this.activeState.set(id);
        this.persist();
    }

    restore(): void {
        const raw = localStorage.getItem(this.storageKey);
        if (!raw) {
            return;
        }
        try {
            const snapshot = JSON.parse(raw) as WorkspaceSnapshot;
            if (snapshot.tabs?.length) {
                this.tabState.set(snapshot.tabs);
                this.activeState.set(snapshot.active);
            }
        } catch {
            localStorage.removeItem(this.storageKey);
        }
    }

    private addTab(tab: TabDescriptor): void {
        this.tabState.update((tabs) => [...tabs, tab]);
        this.activeState.set(tab.id);
        this.persist();
    }

    private persist(): void {
        const snapshot: WorkspaceSnapshot = {
            tabs: this.tabState(),
            active: this.activeState(),
        };
        localStorage.setItem(this.storageKey, JSON.stringify(snapshot));
    }

    private nextId(): string {
        return crypto.randomUUID();
    }
}
