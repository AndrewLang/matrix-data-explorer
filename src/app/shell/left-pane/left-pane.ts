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
    templateUrl: './left-pane.html',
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
