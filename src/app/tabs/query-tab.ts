import { ChangeDetectionStrategy, Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';

import { DataSourceService } from '../core/data-source.service';
import { ExecutionStatusStore } from '../core/execution-status.store';
import { SavedQueryService } from '../core/saved-query.service';
import { RowSelection, SelectionStore } from '../core/selection.store';
import { WorkspaceStore } from '../core/workspace.store';
import { DataGrid } from '../data-grid/data-grid';
import { QueryResult } from '../models/query';
import { QueryScript } from '../query-editor/query-script';
import { SaveQueryDialog, SaveQueryRequest } from '../query-editor/save-query-dialog';
import { SqlEditor } from '../query-editor/sql-editor';
import { SqlFormatterService } from '../query-editor/sql-formatter.service';
import { EmptyState } from '../ui/empty-state/empty-state';
import { Icon } from '../ui/icon/icon';
import { Splitter } from '../ui/splitter/splitter';
import { TabComponentBase, TabKind } from './tab-component-base';

type ResultPanel = 'results' | 'messages';

@Component({
    selector: 'mtx-query-tab',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [SqlEditor, DataGrid, EmptyState, SaveQueryDialog, Icon, Splitter],
    template: `
    <div class="flex flex-col h-full min-h-0">
      <div class="flex items-center gap-3 py-3 px-4 border-b border-border bg-surface/70">
        <button class="inline-flex items-center gap-2 h-[34px] px-4 border border-accent bg-accent text-white rounded-md cursor-pointer text-[13px] font-semibold disabled:opacity-50 disabled:cursor-default shadow-[0_0_16px_rgba(20,153,255,0.24)]" [disabled]="running()" (click)="run()">
          <mtx-icon name="play-fill" /> Run
        </button>
        <button class="inline-flex items-center gap-2 h-[34px] px-3 border border-border bg-field text-ink rounded-md cursor-pointer text-[13px] enabled:hover:border-border-strong enabled:hover:bg-hover disabled:opacity-50 disabled:cursor-default" [disabled]="running()" (click)="runAll()">
          <mtx-icon name="fast-forward-fill" /> Run All
        </button>
        <button class="inline-flex items-center gap-2 h-[34px] px-3 border border-border bg-field text-ink rounded-md cursor-pointer text-[13px] enabled:hover:border-border-strong enabled:hover:bg-hover disabled:opacity-50 disabled:cursor-default" (click)="format()"><mtx-icon name="text-indent-left" /> Format</button>
        <button class="inline-flex items-center gap-2 h-[34px] px-3 border border-border bg-field text-ink rounded-md cursor-pointer text-[13px] enabled:hover:border-border-strong enabled:hover:bg-hover disabled:opacity-50 disabled:cursor-default" [disabled]="running()" (click)="explain()"><mtx-icon name="diagram-3" /> Explain</button>
        <button class="inline-flex items-center gap-2 h-[34px] px-3 border border-border bg-field text-ink rounded-md cursor-pointer text-[13px] enabled:hover:border-border-strong enabled:hover:bg-hover disabled:opacity-50 disabled:cursor-default" (click)="openSave()"><mtx-icon name="save" /> Save</button>
        <span class="flex-1"></span>
        <span class="text-[13px] text-muted">Active: <span class="text-accent">{{ activeSection().name }}</span></span>
        @if (stats()) {
          <span class="text-xs text-muted">{{ stats() }}</span>
        }
      </div>

      @if (variables().length) {
        <div class="flex flex-wrap gap-3 py-2 px-3 border-b border-border bg-panel">
          @for (name of variables(); track name) {
            <label class="flex items-center gap-2">
              <span class="font-mono text-xs text-accent">{{ name }}</span>
              <input
                type="text"
                class="h-6 px-2 bg-field border border-border rounded-md text-ink outline-none"
                [value]="variableValue(name)"
                (input)="setVariable(name, $event)"
              />
            </label>
          }
        </div>
      }

      <div class="shrink-0 min-h-[120px] border-b border-border bg-field" [style.flexBasis.px]="editorHeight()">
        <mtx-sql-editor [(value)]="sql" (cursorLine)="cursorLine.set($event)" />
      </div>

      <mtx-splitter orientation="horizontal" (resize)="resizeEditor($event)" />

      <div class="flex-1 flex flex-col min-h-0">
        <div class="flex border-b border-border bg-surface/70">
          <button
            class="h-11 px-5 bg-transparent text-[13px] cursor-pointer"
            [class.text-accent]="panel() === 'results'"
            [class.border-b-2]="panel() === 'results'"
            [class.border-accent]="panel() === 'results'"
            [class.text-muted]="panel() !== 'results'"
            (click)="panel.set('results')"
          >
            RESULTS
          </button>
          <button
            class="h-11 px-5 bg-transparent text-[13px] cursor-pointer"
            [class.text-accent]="panel() === 'messages'"
            [class.border-b-2]="panel() === 'messages'"
            [class.border-accent]="panel() === 'messages'"
            [class.text-muted]="panel() !== 'messages'"
            (click)="panel.set('messages')"
          >
            MESSAGES
          </button>
        </div>
        <div class="flex-1 min-h-0 overflow-auto">
          @if (panel() === 'results') {
            @if (result()) {
              <mtx-data-grid
                [columns]="result()!.columns"
                [rows]="result()!.rows"
                [name]="tab().title"
                (rowSelected)="onRowSelected($event)"
              />
            } @else {
              <mtx-empty-state glyph="play-circle" title="No results" hint="Run a query to see rows." />
            }
          } @else {
            <pre class="m-0 p-4 font-mono text-xs text-muted whitespace-pre-wrap">{{ message() }}</pre>
          }
        </div>
      </div>
    </div>

    @if (showSave()) {
      <mtx-save-query-dialog
        [defaultName]="tab().title"
        (saved)="saveQuery($event)"
        (closed)="showSave.set(false)"
      />
    }
  `,
})
export class QueryTab extends TabComponentBase implements OnInit {
    readonly kind: TabKind = 'query';

    private readonly dataSource = inject(DataSourceService);
    private readonly selection = inject(SelectionStore);
    private readonly formatter = inject(SqlFormatterService);
    private readonly status = inject(ExecutionStatusStore);
    private readonly savedQueries = inject(SavedQueryService);
    private readonly workspace = inject(WorkspaceStore);

    readonly sql = signal('SELECT * FROM table_name;');
    readonly cursorLine = signal(0);
    readonly result = signal<QueryResult | null>(null);
    readonly message = signal('Ready.');
    readonly stats = signal('');
    readonly panel = signal<ResultPanel>('results');
    readonly running = signal(false);
    readonly showSave = signal(false);
    readonly variableValues = signal<Record<string, string>>({});
    readonly editorHeight = signal(240);

    readonly sections = computed(() => QueryScript.sections(this.sql()));
    readonly activeSection = computed(() => QueryScript.sectionAt(this.sql(), this.cursorLine()));
    readonly variables = computed(() => QueryScript.variables(this.activeSection().sql));

    private readonly sourceKind = computed(() => {
        const id = this.tab().sourceId;
        return this.dataSource.sources().find((source) => source.id === id)?.kind ?? '';
    });

    ngOnInit(): void {
        const descriptor = this.tab();
        if (descriptor.script) {
            this.sql.set(descriptor.script);
        }
    }

    run(): void {
        void this.execute(this.boundActive());
    }

    resizeEditor(delta: number): void {
        this.editorHeight.update((height) => Math.min(900, Math.max(120, height + delta)));
    }

    @HostListener('document:keydown', ['$event'])
    onKeydown(event: KeyboardEvent): void {
        if (event.key !== 'F5') {
            return;
        }
        if (this.workspace.activeTabId() !== this.tab().id) {
            return;
        }
        event.preventDefault();
        if (!this.running()) {
            this.run();
        }
    }

    async runAll(): Promise<void> {
        const descriptor = this.tab();
        if (!descriptor.sourceId) {
            return;
        }
        this.running.set(true);
        this.status.running('Running all sections...');
        const log: string[] = [];
        try {
            for (const section of this.sections()) {
                const bound = QueryScript.bind(section.sql, this.variableValues());
                const result = await this.dataSource.execute(descriptor.sourceId, bound, descriptor.database);
                this.result.set(result);
                log.push(`${section.name}: ${result.stats.rowCount} rows in ${result.stats.elapsedMs} ms`);
            }
            this.message.set(log.join('\n'));
            this.stats.set(`${this.sections().length} sections`);
            this.status.success(`Ran ${this.sections().length} sections`);
            this.panel.set('results');
        } catch (error) {
            log.push(String(error));
            this.message.set(log.join('\n'));
            this.stats.set('Failed');
            this.status.error(String(error));
            this.panel.set('messages');
        } finally {
            this.running.set(false);
        }
    }

    format(): void {
        this.sql.set(this.formatter.format(this.sql(), this.sourceKind()));
    }

    explain(): void {
        void this.execute(`EXPLAIN ${this.boundActive()}`);
    }

    openSave(): void {
        this.showSave.set(true);
    }

    async saveQuery(request: SaveQueryRequest): Promise<void> {
        const descriptor = this.tab();
        if (!descriptor.sourceId) {
            return;
        }
        await this.savedQueries.save({
            id: descriptor.savedQueryId ?? crypto.randomUUID(),
            dataSourceId: descriptor.sourceId,
            name: request.name,
            folder: request.folder,
            script: this.sql(),
        });
        this.showSave.set(false);
        this.status.success(`Saved query "${request.name}"`);
    }

    setVariable(name: string, event: Event): void {
        const value = (event.target as HTMLInputElement).value;
        this.variableValues.update((map) => ({ ...map, [name]: value }));
    }

    variableValue(name: string): string {
        return this.variableValues()[name] ?? '';
    }

    onRowSelected(selection: RowSelection): void {
        this.selection.select(this.tab().id, selection.columns, selection.rows, selection.index);
    }

    private boundActive(): string {
        return QueryScript.bind(this.activeSection().sql, this.variableValues());
    }

    private async execute(script: string): Promise<void> {
        const descriptor = this.tab();
        if (!descriptor.sourceId || !script.trim()) {
            return;
        }
        this.running.set(true);
        this.status.running('Executing query...');
        try {
            const result = await this.dataSource.execute(descriptor.sourceId, script, descriptor.database);
            this.result.set(result);
            this.stats.set(`${result.stats.rowCount} rows in ${result.stats.elapsedMs} ms`);
            this.message.set(`Query completed in ${result.stats.elapsedMs} ms.`);
            this.status.success(`Query completed in ${result.stats.elapsedMs} ms`);
            this.panel.set('results');
        } catch (error) {
            this.message.set(String(error));
            this.stats.set('Failed');
            this.status.error(String(error));
            this.panel.set('messages');
        } finally {
            this.running.set(false);
        }
    }
}
