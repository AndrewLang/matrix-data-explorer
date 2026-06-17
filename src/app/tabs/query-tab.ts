import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';

import { DataSourceService } from '../core/data-source.service';
import { ExecutionStatusStore } from '../core/execution-status.store';
import { SavedQueryService } from '../core/saved-query.service';
import { RowSelection, SelectionStore } from '../core/selection.store';
import { DataGrid } from '../data-grid/data-grid';
import { QueryResult } from '../models/query';
import { QueryScript } from '../query-editor/query-script';
import { SaveQueryDialog, SaveQueryRequest } from '../query-editor/save-query-dialog';
import { SqlEditor } from '../query-editor/sql-editor';
import { SqlFormatterService } from '../query-editor/sql-formatter.service';
import { EmptyState } from '../ui/empty-state/empty-state';
import { Icon } from '../ui/icon/icon';
import { TabComponentBase, TabKind } from './tab-component-base';

type ResultPanel = 'results' | 'messages';

@Component({
    selector: 'app-query-tab',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [SqlEditor, DataGrid, EmptyState, SaveQueryDialog, Icon],
    template: `
    <div class="query-tab">
      <div class="toolbar">
        <button class="run" [disabled]="running()" (click)="run()">
          <app-icon name="play-fill" /> Run
        </button>
        <button [disabled]="running()" (click)="runAll()">
          <app-icon name="fast-forward-fill" /> Run All
        </button>
        <button (click)="format()"><app-icon name="text-indent-left" /> Format</button>
        <button [disabled]="running()" (click)="explain()"><app-icon name="diagram-3" /> Explain</button>
        <button (click)="openSave()"><app-icon name="save" /> Save</button>
        <span class="spacer"></span>
        <span class="active">Active: {{ activeSection().name }}</span>
        @if (stats()) {
          <span class="stats">{{ stats() }}</span>
        }
      </div>

      @if (variables().length) {
        <div class="variables">
          @for (name of variables(); track name) {
            <label class="variable">
              <span class="variable-name">{{ name }}</span>
              <input
                type="text"
                [value]="variableValue(name)"
                (input)="setVariable(name, $event)"
              />
            </label>
          }
        </div>
      }

      <div class="editor">
        <app-sql-editor [(value)]="sql" (cursorLine)="cursorLine.set($event)" />
      </div>

      <div class="panel">
        <div class="panel-tabs">
          <button [class.active]="panel() === 'results'" (click)="panel.set('results')">
            RESULTS
          </button>
          <button [class.active]="panel() === 'messages'" (click)="panel.set('messages')">
            MESSAGES
          </button>
        </div>
        <div class="panel-body">
          @if (panel() === 'results') {
            @if (result()) {
              <app-data-grid
                [columns]="result()!.columns"
                [rows]="result()!.rows"
                [name]="tab().title"
                (rowSelected)="onRowSelected($event)"
              />
            } @else {
              <app-empty-state glyph="play-circle" title="No results" hint="Run a query to see rows." />
            }
          } @else {
            <pre class="messages">{{ message() }}</pre>
          }
        </div>
      </div>
    </div>

    @if (showSave()) {
      <app-save-query-dialog
        [defaultName]="tab().title"
        (saved)="saveQuery($event)"
        (closed)="showSave.set(false)"
      />
    }
  `,
    styleUrl: './query-tab.scss',
})
export class QueryTab extends TabComponentBase implements OnInit {
    readonly kind: TabKind = 'query';

    private readonly dataSource = inject(DataSourceService);
    private readonly selection = inject(SelectionStore);
    private readonly formatter = inject(SqlFormatterService);
    private readonly status = inject(ExecutionStatusStore);
    private readonly savedQueries = inject(SavedQueryService);

    readonly sql = signal('SELECT 1;');
    readonly cursorLine = signal(0);
    readonly result = signal<QueryResult | null>(null);
    readonly message = signal('Ready.');
    readonly stats = signal('');
    readonly panel = signal<ResultPanel>('results');
    readonly running = signal(false);
    readonly showSave = signal(false);
    readonly variableValues = signal<Record<string, string>>({});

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

    async runAll(): Promise<void> {
        const descriptor = this.tab();
        if (!descriptor.sourceId) {
            return;
        }
        this.running.set(true);
        this.status.running('Running all sections…');
        const log: string[] = [];
        try {
            for (const section of this.sections()) {
                const bound = QueryScript.bind(section.sql, this.variableValues());
                const result = await this.dataSource.execute(descriptor.sourceId, bound);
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
        this.status.success(`Saved query “${request.name}”`);
    }

    setVariable(name: string, event: Event): void {
        const value = (event.target as HTMLInputElement).value;
        this.variableValues.update((map) => ({ ...map, [name]: value }));
    }

    variableValue(name: string): string {
        return this.variableValues()[name] ?? '';
    }

    onRowSelected(selection: RowSelection): void {
        this.selection.select(selection.columns, selection.rows, selection.index);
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
        this.status.running('Executing query…');
        try {
            const result = await this.dataSource.execute(descriptor.sourceId, script);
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
