import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';

import { ConnectionDialog } from '../connection-dialog/connection-dialog';
import { DataSourceService } from '../core/data-source.service';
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

@Component({
    selector: 'app-source-item',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [StatusDot, TreeView, Icon, ContextMenu, ConnectionDialog, DialogShell],
    template: `
    <div class="source">
      <div class="head" (click)="toggle()" (contextmenu)="openMenu($event)">
        <app-icon class="twist" [name]="expanded() ? 'caret-down-fill' : 'caret-right-fill'" />
        <app-status-dot [state]="connState()" />
        <span class="name">{{ source().name }}</span>
        <button class="query" title="New query" (click)="openQuery($event)">
          <app-icon name="lightning-charge-fill" />
        </button>
      </div>

      @if (expanded()) {
        @if (needsUnlock()) {
          <form class="unlock" (submit)="submitUnlock($event)">
            <input
              type="password"
              [value]="master()"
              (input)="setMaster($event)"
              [placeholder]="
                needsUnlock() === 'uninitialized' ? 'Set master password' : 'Master password'
              "
            />
            <button type="submit">Unlock</button>
          </form>
        } @else if (error()) {
          <p class="error">{{ error() }}</p>
        } @else if (connState() === 'connected') {
          <app-tree-view
            [roots]="roots()"
            [loadChildren]="loadChildren"
            (activated)="onActivate($event)"
          />
          @if (savedGroups().length) {
            <div class="saved">
              <div class="saved-head">SAVED QUERIES</div>
              @for (group of savedGroups(); track group.folder) {
                <div class="folder">{{ group.folder }}</div>
                @for (query of group.queries; track query.id) {
                  <div class="saved-query" (click)="openSaved(query)">
                    <app-icon name="bookmark" /> {{ query.name }}
                  </div>
                }
              }
            </div>
          }
        }
      }
    </div>

    @if (menuOpen()) {
      <app-context-menu
        [x]="menuX()"
        [y]="menuY()"
        [items]="menuItems()"
        (chosen)="onMenu($event)"
        (dismissed)="menuOpen.set(false)"
      />
    }

    @if (showEdit() && editDetail()) {
      <app-connection-dialog
        [editSource]="editDetail()"
        (saved)="onEdited()"
        (closed)="showEdit.set(false)"
      />
    }

    @if (showConfirm()) {
      <app-dialog-shell
        title="Remove data source"
        [subtitle]="'Remove ' + source().name + '?'"
        (dismissed)="showConfirm.set(false)"
      >
        <p class="confirm-text">
          This removes the connection and deletes its saved credentials. This cannot be undone.
        </p>
        <div footer class="confirm-actions">
          <button type="button" class="secondary" (click)="showConfirm.set(false)">Cancel</button>
          <button type="button" class="danger" (click)="confirmRemove()">Remove</button>
        </div>
      </app-dialog-shell>
    }
  `,
    styleUrl: './source-item.scss',
})
export class SourceItem {
    private readonly dataSource = inject(DataSourceService);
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

    readonly menuOpen = signal(false);
    readonly menuX = signal(0);
    readonly menuY = signal(0);
    readonly showEdit = signal(false);
    readonly editDetail = signal<DataSourceDetail | null>(null);
    readonly showConfirm = signal(false);

    readonly savedGroups = computed(() => {
        const list = this.savedQueries.bySource()[this.source().id] ?? [];
        const groups = new Map<string, SavedQuery[]>();
        for (const query of list) {
            if (!groups.has(query.folder)) {
                groups.set(query.folder, []);
            }
            groups.get(query.folder)!.push(query);
        }
        return [...groups.entries()].map(([folder, queries]) => ({ folder, queries }));
    });

    readonly loadChildren = (path: string[]): Promise<TreeNode[]> =>
        this.dataSource.getTree(this.source().id, path);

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
        if (node.kind === 'table' || node.kind === 'view') {
            this.workspace.openTable(this.source().id, node.id, node.label);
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
