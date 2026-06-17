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
import { UiStore } from '../../core/ui.store';
import { SourceItem } from '../../tree/source-item';
import { EmptyState } from '../../ui/empty-state/empty-state';
import { IconButton } from '../../ui/icon-button/icon-button';
import { SearchBox } from '../../ui/search-box/search-box';

@Component({
    selector: 'app-left-pane',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [IconButton, SearchBox, EmptyState, SourceItem, ConnectionDialog],
    template: `
    <aside class="left-pane">
      <div class="header">
        <span class="title">DATA SOURCES</span>
        <app-icon-button glyph="plus-lg" title="Add data source" (pressed)="openDialog()" />
      </div>
      <div class="search">
        <app-search-box placeholder="Search data sources..." [(value)]="filter" />
      </div>
      <div class="body">
        @if (filtered().length) {
          @for (source of filtered(); track source.id) {
            <app-source-item [source]="source" />
          }
        } @else {
          <app-empty-state
            glyph="database"
            title="No data sources yet"
            hint="Add a connection to get started."
          />
        }
      </div>
      <div class="footer">
        <app-icon-button glyph="gear" label="Settings" (pressed)="ui.openSettings()" />
      </div>
    </aside>

    @if (showDialog()) {
      <app-connection-dialog (saved)="onSaved()" (closed)="showDialog.set(false)" />
    }
  `,
    styleUrl: './left-pane.scss',
})
export class LeftPane implements OnInit {
    private readonly dataSource = inject(DataSourceService);
    readonly ui = inject(UiStore);

    readonly filter = signal('');
    readonly showDialog = signal(false);

    readonly filtered = computed(() => {
        const term = this.filter().trim().toLowerCase();
        const sources = this.dataSource.sources();
        if (!term) {
            return sources;
        }
        return sources.filter((source) => source.name.toLowerCase().includes(term));
    });

    ngOnInit(): void {
        void this.dataSource.refresh();
    }

    openDialog(): void {
        this.showDialog.set(true);
    }

    onSaved(): void {
        this.showDialog.set(false);
    }
}
