import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';

import { ConnectionDialog } from '../connection-dialog/connection-dialog';
import { DataSourceService } from '../core/data-source.service';
import { ProviderIconService } from '../core/provider-icon.service';
import { SavedQueryService } from '../core/saved-query.service';
import { VaultService } from '../core/vault.service';
import { WorkspaceStore } from '../core/workspace.store';
import { DataSourceDetail, DataSourceSummary } from '../models/data-source';
import { SavedQuery } from '../models/saved-query';
import { TreeNode } from '../models/tree';
import { ContextMenu, ContextMenuItem } from '../ui/context-menu/context-menu';
import { DialogShell } from '../ui/dialog-shell/dialog-shell';
import { Icon } from '../ui/icon/icon';
import { ConnectionState, StatusDot } from '../ui/status-dot/status-dot';
import { TreeNodeModel } from './tree-node-component-base';
import { TreeView } from './tree-view';

type UnlockNeed = 'locked' | 'uninitialized' | null;

const TABLES_NODE_ID = '__tables__';
const QUERIES_NODE_ID = '__saved_queries__';

@Component({
    selector: 'mtx-source-item',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [StatusDot, TreeView, Icon, ContextMenu, ConnectionDialog, DialogShell],
    templateUrl: './source-item.html',
})
export class SourceItem {
    private readonly dataSource = inject(DataSourceService);
    private readonly icons = inject(ProviderIconService);
    private readonly vault = inject(VaultService);
    private readonly workspace = inject(WorkspaceStore);
    private readonly savedQueries = inject(SavedQueryService);

    readonly source = input.required<DataSourceSummary>();

    readonly expanded = signal(false);
    readonly connState = signal<ConnectionState>('disconnected');
    readonly roots = signal<TreeNode[]>([]);
    readonly error = signal<string | null>(null);
    readonly needsUnlock = signal<UnlockNeed>(null);
    readonly master = signal('');
    private readonly refreshTick = signal(0);

    readonly menuOpen = signal(false);
    readonly menuX = signal(0);
    readonly menuY = signal(0);
    readonly showEdit = signal(false);
    readonly editDetail = signal<DataSourceDetail | null>(null);
    readonly showConfirm = signal(false);
    readonly queryMenuOpen = signal(false);
    readonly queryMenuX = signal(0);
    readonly queryMenuY = signal(0);
    readonly menuQuery = signal<SavedQuery | null>(null);
    readonly showRename = signal(false);
    readonly renameValue = signal('');
    readonly showQueryConfirm = signal(false);
    readonly active = computed(() => this.workspace.activeTab()?.sourceId === this.source().id);

    readonly treeRoots = computed<TreeNode[]>(() => {
        this.refreshTick();
        const saved = this.savedQueries.bySource()[this.source().id] ?? [];
        if (!saved.length) {
            return [...this.roots()];
        }
        return [
            {
                id: TABLES_NODE_ID,
                kind: 'folder',
                label: 'Tables',
                glyph: 'table',
                expandable: true,
            },
            {
                id: QUERIES_NODE_ID,
                kind: 'folder',
                label: 'Queries',
                glyph: 'bookmarks',
                expandable: true,
            },
        ];
    });

    readonly loadChildren = (path: string[]): Promise<TreeNode[]> => {
        if (path[0] === QUERIES_NODE_ID) {
            return Promise.resolve(this.queryNodes());
        }
        if (path[0] === TABLES_NODE_ID) {
            return this.dataSource.getTree(this.source().id, path.slice(1));
        }
        return this.dataSource.getTree(this.source().id, path);
    };

    private queryNodes(): TreeNode[] {
        const list = this.savedQueries.bySource()[this.source().id] ?? [];
        return [...list]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((query) => ({
                id: query.id,
                kind: 'query' as const,
                label: query.name,
                glyph: 'bookmark',
                expandable: false,
            }));
    }

    sourceGlyph(): string {
        return this.icons.sourceGlyphFor(this.source().kind);
    }

    sourceColor(): string {
        return this.icons.colorFor(this.source().kind);
    }

    toggle(): void {
        const next = !this.expanded();
        this.expanded.set(next);
        if (next && this.connState() === 'disconnected') {
            void this.connect();
        }
    }

    async openQuery(event: Event): Promise<void> {
        event.stopPropagation();
        await this.startQuery();
    }

    private async startQuery(): Promise<void> {
        await this.ensureConnected();
        if (this.connState() === 'connected') {
            this.workspace.openQuery(this.source().id, this.source().name);
        }
    }

    menuItems(): ContextMenuItem[] {
        const items: ContextMenuItem[] = [
            { id: 'query', label: 'New Query', icon: 'lightning-charge' },
        ];
        if (this.connState() === 'connected') {
            items.push({ id: 'refresh', label: 'Refresh', icon: 'arrow-repeat' });
            items.push({ id: 'disconnect', label: 'Disconnect', icon: 'plug' });
        }
        items.push({ id: 'edit', label: 'Edit', icon: 'pencil' });
        items.push({ id: 'remove', label: 'Remove', icon: 'trash', danger: true });
        return items;
    }

    openMenu(event: MouseEvent): void {
        event.preventDefault();
        event.stopPropagation();
        this.menuX.set(event.clientX);
        this.menuY.set(event.clientY);
        this.menuOpen.set(true);
    }

    onMenu(id: string): void {
        this.menuOpen.set(false);
        switch (id) {
            case 'query':
                void this.startQuery();
                break;
            case 'refresh':
                void this.reload();
                break;
            case 'disconnect':
                void this.disconnect();
                break;
            case 'edit':
                void this.edit();
                break;
            case 'remove':
                this.showConfirm.set(true);
                break;
        }
    }

    private async reload(): Promise<void> {
        if (this.connState() !== 'connected') {
            return;
        }
        const roots = await this.dataSource.getTree(this.source().id, []);
        this.roots.set(roots);
        await this.savedQueries.refresh(this.source().id);
        this.refreshTick.update((tick) => tick + 1);
    }

    private async disconnect(): Promise<void> {
        await this.dataSource.disconnect(this.source().id);
        this.connState.set('disconnected');
        this.roots.set([]);
        this.expanded.set(false);
    }

    private async edit(): Promise<void> {
        const detail = await this.dataSource.getDetail(this.source().id);
        this.editDetail.set(detail);
        this.showEdit.set(true);
    }

    onEdited(): void {
        this.showEdit.set(false);
        this.editDetail.set(null);
        this.connState.set('disconnected');
        this.roots.set([]);
        this.expanded.set(false);
    }

    async confirmRemove(): Promise<void> {
        await this.dataSource.remove(this.source().id);
        this.showConfirm.set(false);
    }

    setMaster(event: Event): void {
        this.master.set((event.target as HTMLInputElement).value);
    }

    async submitUnlock(event: Event): Promise<void> {
        event.preventDefault();
        try {
            await this.vault.ensureReady(this.master());
            this.needsUnlock.set(null);
            this.master.set('');
            await this.connect();
        } catch (error) {
            this.error.set(String(error));
        }
    }

    onActivate(node: TreeNodeModel): void {
        if (node.kind === 'query') {
            const query = (this.savedQueries.bySource()[this.source().id] ?? []).find(
                (item) => item.id === node.id,
            );
            if (query) {
                this.openSaved(query);
            }
            return;
        }
        if (node.kind === 'table' || node.kind === 'view') {
            this.workspace.openTable(this.source().id, node.id, node.label, node.database);
            return;
        }
        if (node.kind === 'container') {
            this.workspace.openQuery(this.source().id, node.label, `logs ${node.id}`);
            return;
        }
        if (node.kind === 'file') {
            const kind = this.source().kind;
            let script: string;
            switch (kind) {
                case 'ssh':
                    script = `cat ${node.id}`;
                    break;
                case 's3':
                case 'azureblob':
                    script = `get ${node.id}`;
                    break;
                case 'elasticsearch':
                    script = `GET ${node.id}/_search`;
                    break;
                default:
                    script = `inspect ${node.id}`;
            }
            this.workspace.openQuery(this.source().id, node.label, script);
        }
    }

    openSaved(query: SavedQuery): void {
        this.workspace.openQuery(this.source().id, query.name, query.script, query.id);
    }

    onNodeMenu(event: { node: TreeNodeModel; x: number; y: number }): void {
        if (event.node.kind !== 'query') {
            return;
        }
        const query = (this.savedQueries.bySource()[this.source().id] ?? []).find(
            (item) => item.id === event.node.id,
        );
        if (!query) {
            return;
        }
        this.menuQuery.set(query);
        this.queryMenuX.set(event.x);
        this.queryMenuY.set(event.y);
        this.queryMenuOpen.set(true);
    }

    queryMenuItems(): ContextMenuItem[] {
        return [
            { id: 'open', label: 'Open', icon: 'box-arrow-up-right' },
            { id: 'rename', label: 'Rename', icon: 'pencil' },
            { id: 'remove', label: 'Remove', icon: 'trash', danger: true },
        ];
    }

    onQueryMenu(id: string): void {
        this.queryMenuOpen.set(false);
        if (id === 'open') {
            const query = this.menuQuery();
            if (query) {
                this.openSaved(query);
            }
            return;
        }
        if (id === 'rename') {
            this.renameValue.set(this.menuQuery()?.name ?? '');
            this.showRename.set(true);
            return;
        }
        if (id === 'remove') {
            this.showQueryConfirm.set(true);
        }
    }

    setRename(event: Event): void {
        this.renameValue.set((event.target as HTMLInputElement).value);
    }

    async confirmRename(): Promise<void> {
        const query = this.menuQuery();
        const name = this.renameValue().trim();
        if (!query || !name || name === query.name) {
            this.showRename.set(false);
            return;
        }
        await this.savedQueries.save({ ...query, name });
        const tab = this.workspace.tabs().find((item) => item.savedQueryId === query.id);
        if (tab) {
            this.workspace.updateTab(tab.id, { title: name });
        }
        this.showRename.set(false);
        this.menuQuery.set(null);
        this.refreshTick.update((tick) => tick + 1);
    }

    async confirmRemoveQuery(): Promise<void> {
        const query = this.menuQuery();
        if (!query) {
            this.showQueryConfirm.set(false);
            return;
        }
        await this.savedQueries.remove(query);
        this.showQueryConfirm.set(false);
        this.menuQuery.set(null);
        this.refreshTick.update((tick) => tick + 1);
    }

    private async ensureConnected(): Promise<void> {
        if (this.connState() !== 'connected') {
            this.expanded.set(true);
            await this.connect();
        }
    }

    private async connect(): Promise<void> {
        this.connState.set('connecting');
        this.error.set(null);
        try {
            await this.dataSource.connect(this.source().id);
            const roots = await this.dataSource.getTree(this.source().id, []);
            this.roots.set(roots);
            this.connState.set('connected');
            void this.savedQueries.refresh(this.source().id);
        } catch (error) {
            const message = String(error);
            const need = this.unlockNeed(message);
            if (need) {
                this.needsUnlock.set(need);
                this.connState.set('disconnected');
            } else {
                this.connState.set('error');
                this.error.set(message);
            }
        }
    }

    private unlockNeed(message: string): UnlockNeed {
        if (message.includes('not initialized')) {
            return 'uninitialized';
        }
        if (message.includes('vault is locked')) {
            return 'locked';
        }
        return null;
    }
}
