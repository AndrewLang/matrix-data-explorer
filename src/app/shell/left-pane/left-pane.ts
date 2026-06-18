import {
    ChangeDetectionStrategy,
    Component,
    OnInit,
    computed,
    inject,
    signal,
} from '@angular/core';

import { ConnectionDialog } from '../../connection-dialog/connection-dialog';
import { DataSourceService } from '../../core/data-source.service';
import { ProviderIconService } from '../../core/provider-icon.service';
import { UiStore } from '../../core/ui.store';
import { DataSourceSummary } from '../../models/data-source';
import { SourceGroup } from '../../tree/source-group';
import { EmptyState } from '../../ui/empty-state/empty-state';
import { IconButton } from '../../ui/icon-button/icon-button';
import { SearchBox } from '../../ui/search-box/search-box';

@Component({
    selector: 'mtx-left-pane',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [IconButton, SearchBox, EmptyState, SourceGroup, ConnectionDialog],
    host: { class: 'flex flex-[0_0_auto] min-h-0' },
    template: `
    <aside class="flex flex-col flex-1 min-w-0 border-r border-border bg-panel">
      <div class="flex items-center justify-between h-12 px-4 border-b border-border">
        <span class="text-[11px] font-semibold tracking-[0.08em] text-muted">DATA SOURCES</span>
        <mtx-icon-button glyph="plus-lg" title="Add data source" (pressed)="openDialog()" />
      </div>
      <div class="px-4 py-2.5">
        <mtx-search-box placeholder="Search data sources..." [(value)]="filter" />
      </div>
      <div class="flex-1 overflow-auto">
        @if (groups().length) {
          @for (group of groups(); track group.kind) {
            <mtx-source-group [label]="group.label" [glyph]="group.glyph" [sources]="group.sources" />
          }
        } @else {
          <mtx-empty-state
            glyph="database"
            title="No data sources yet"
            hint="Add a connection to get started."
          />
        }
      </div>
      <div class="border-t border-border py-2 px-3">
        <mtx-icon-button glyph="gear" label="Settings" (pressed)="ui.openSettings()" />
      </div>
    </aside>

    @if (showDialog()) {
      <mtx-connection-dialog (saved)="onSaved()" (closed)="showDialog.set(false)" />
    }
  `,
})
export class LeftPane implements OnInit {
    private readonly dataSource = inject(DataSourceService);
    private readonly icons = inject(ProviderIconService);
    readonly ui = inject(UiStore);

    readonly filter = signal('');
    readonly showDialog = signal(false);

    readonly groups = computed(() => {
        const term = this.filter().trim().toLowerCase();
        const sources = this.dataSource.sources();
        const providers = this.dataSource.providers();
        const filtered = term
            ? sources.filter((source) => source.name.toLowerCase().includes(term))
            : sources;
        const byKind = new Map<string, DataSourceSummary[]>();
        for (const source of filtered) {
            const bucket = byKind.get(source.kind) ?? [];
            bucket.push(source);
            byKind.set(source.kind, bucket);
        }
        return Array.from(byKind, ([kind, items]) => ({
            kind,
            label: providers.find((provider) => provider.kind === kind)?.displayName ?? kind,
            glyph: this.icons.glyphFor(kind),
            sources: items,
        })).sort((a, b) => a.label.localeCompare(b.label));
    });

    ngOnInit(): void {
        void this.dataSource.refresh();
        void this.dataSource.loadProviders();
    }

    openDialog(): void {
        this.showDialog.set(true);
    }

    onSaved(): void {
        this.showDialog.set(false);
    }
}
