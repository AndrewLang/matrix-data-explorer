import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';

import { DataSourceService } from '../core/data-source.service';
import { SavedQueryService } from '../core/saved-query.service';
import { VaultService } from '../core/vault.service';
import { WorkspaceStore } from '../core/workspace.store';
import { DataSourceSummary } from '../models/data-source';
import { SavedQuery } from '../models/saved-query';
import { TreeNode } from '../models/tree';
import { ConnectionState, StatusDot } from '../ui/status-dot/status-dot';
import { TreeNodeModel } from './tree-node-component-base';
import { TreeView } from './tree-view';

type UnlockNeed = 'locked' | 'uninitialized' | null;

@Component({
    selector: 'app-source-item',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [StatusDot, TreeView],
    template: `
    <div class="source">
      <div class="head" (click)="toggle()">
        <span class="twist">{{ expanded() ? '▾' : '▸' }}</span>
        <app-status-dot [state]="connState()" />
        <span class="name">{{ source().name }}</span>
        <button class="query" title="New query" (click)="openQuery($event)">⚡</button>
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
                  <div class="saved-query" (click)="openSaved(query)">⚡ {{ query.name }}</div>
                }
              }
            </div>
          }
        }
      }
    </div>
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
        await this.ensureConnected();
        if (this.connState() === 'connected') {
            this.workspace.openQuery(this.source().id, this.source().name);
        }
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
