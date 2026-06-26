import { ChangeDetectionStrategy, Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';

import { DataSourceService } from '../core/data-source.service';
import { ExecutionStatusStore } from '../core/execution-status.store';
import { SavedQueryService } from '../core/saved-query.service';
import { RowSelection, SelectionStore } from '../core/selection.store';
import { WorkspaceStore } from '../core/workspace.store';
import { DataGrid } from '../data-grid/data-grid';
import { QueryResult } from '../models/query';
import { SAVED_QUERY_FOLDERS } from '../models/saved-query';
import { QueryScript } from '../query-editor/query-script';
import { SaveQueryDialog, SaveQueryRequest } from '../query-editor/save-query-dialog';
import { SqlEditor } from '../query-editor/sql-editor';
import { SqlFormatterService } from '../query-editor/sql-formatter.service';
import { EmptyState } from '../ui/empty-state/empty-state';
import { Icon } from '../ui/icon/icon';
import { Spinner } from '../ui/spinner/spinner';
import { Splitter } from '../ui/splitter/splitter';
import { TabComponentBase, TabKind } from './tab-component-base';

type ResultPanel = 'results' | 'messages';

interface SectionResult {
    name: string;
    result: QueryResult | null;
    error: string | null;
    stats: string;
}

@Component({
    selector: 'mtx-query-tab',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [SqlEditor, DataGrid, EmptyState, SaveQueryDialog, Icon, Spinner, Splitter],
    templateUrl: './query-tab.html',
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
    readonly results = signal<SectionResult[]>([]);
    readonly activeResultIndex = signal(0);
    readonly activeResult = computed(() => this.results()[this.activeResultIndex()] ?? null);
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
        if (this.workspace.activeTabId() !== this.tab().id) {
            return;
        }
        if ((event.ctrlKey || event.metaKey) && (event.key === 's' || event.key === 'S')) {
            event.preventDefault();
            this.openSave();
            return;
        }
        if (event.key !== 'F5') {
            return;
        }
        event.preventDefault();
        if (this.running()) {
            return;
        }
        if (event.shiftKey) {
            void this.runAll();
        } else {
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
        const sections = this.sections();
        const collected: SectionResult[] = [];
        const log: string[] = [];
        for (const section of sections) {
            const bound = QueryScript.bind(section.sql, this.variableValues());
            try {
                const result = await this.dataSource.execute(
                    descriptor.sourceId,
                    bound,
                    descriptor.database,
                );
                collected.push({
                    name: section.name,
                    result,
                    error: null,
                    stats: `${result.stats.rowCount} rows in ${result.stats.elapsedMs} ms`,
                });
                log.push(
                    `${section.name}: ${result.stats.rowCount} rows in ${result.stats.elapsedMs} ms`,
                );
            } catch (error) {
                collected.push({ name: section.name, result: null, error: String(error), stats: 'Failed' });
                log.push(`${section.name}: ${error}`);
            }
        }
        this.results.set(collected);
        this.activeResultIndex.set(0);
        this.message.set(log.join('\n'));
        this.stats.set(`${sections.length} sections`);
        this.status.success(`Ran ${sections.length} sections`);
        const hasGrid = collected.some((item) => !!item.result && item.result.columns.length > 0);
        this.panel.set(hasGrid ? 'results' : 'messages');
        this.running.set(false);
    }

    format(): void {
        this.sql.set(this.formatter.format(this.sql(), this.sourceKind()));
    }

    explain(): void {
        void this.execute(`EXPLAIN ${this.boundActive()}`);
    }

    openSave(): void {
        const descriptor = this.tab();
        if (descriptor.savedQueryId && descriptor.sourceId) {
            const existing = this.savedQueries
                .listFor(descriptor.sourceId)
                .find((query) => query.id === descriptor.savedQueryId);
            void this.persist(descriptor.title, existing?.folder ?? SAVED_QUERY_FOLDERS[0]);
            return;
        }
        this.showSave.set(true);
    }

    async saveQuery(request: SaveQueryRequest): Promise<void> {
        await this.persist(request.name, request.folder);
    }

    private async persist(name: string, folder: string): Promise<void> {
        const descriptor = this.tab();
        if (!descriptor.sourceId) {
            return;
        }
        const id = descriptor.savedQueryId ?? crypto.randomUUID();
        await this.savedQueries.save({
            id,
            dataSourceId: descriptor.sourceId,
            name,
            folder,
            script: this.sql(),
        });
        this.workspace.updateTab(descriptor.id, {
            title: name,
            glyph: 'bookmark-fill',
            savedQueryId: id,
        });
        this.showSave.set(false);
        this.status.success(`Saved query "${name}"`);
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

    private async execute(script: string, name = this.activeSection().name): Promise<void> {
        const descriptor = this.tab();
        if (!descriptor.sourceId || !script.trim()) {
            return;
        }
        this.running.set(true);
        this.status.running('Executing query...');
        try {
            const result = await this.dataSource.execute(descriptor.sourceId, script, descriptor.database);
            this.results.set([
                {
                    name,
                    result,
                    error: null,
                    stats: `${result.stats.rowCount} rows in ${result.stats.elapsedMs} ms`,
                },
            ]);
            this.activeResultIndex.set(0);
            this.stats.set(`${result.stats.rowCount} rows in ${result.stats.elapsedMs} ms`);
            const hasGrid = result.columns.length > 0;
            this.message.set(
                hasGrid
                    ? `Query completed in ${result.stats.elapsedMs} ms.`
                    : `Command completed successfully in ${result.stats.elapsedMs} ms.`,
            );
            this.status.success(`Query completed in ${result.stats.elapsedMs} ms`);
            this.panel.set(hasGrid ? 'results' : 'messages');
        } catch (error) {
            this.results.set([{ name, result: null, error: String(error), stats: 'Failed' }]);
            this.activeResultIndex.set(0);
            this.message.set(String(error));
            this.stats.set('Failed');
            this.status.error(String(error));
            this.panel.set('messages');
        } finally {
            this.running.set(false);
        }
    }
}
