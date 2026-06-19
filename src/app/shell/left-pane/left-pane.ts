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
import { ContextMenu, ContextMenuItem } from '../../ui/context-menu/context-menu';
import { EmptyState } from '../../ui/empty-state/empty-state';
import { Icon } from '../../ui/icon/icon';
import { IconButton } from '../../ui/icon-button/icon-button';
import { SearchBox } from '../../ui/search-box/search-box';

type GroupMode = 'group' | 'provider' | 'none';

@Component({
    selector: 'mtx-left-pane',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [IconButton, SearchBox, EmptyState, SourceGroup, ConnectionDialog, ContextMenu, Icon],
    host: { class: 'flex flex-[0_0_auto] min-h-0' },
    templateUrl: './left-pane.html',
})
export class LeftPane implements OnInit {
    private readonly dataSource = inject(DataSourceService);
    private readonly icons = inject(ProviderIconService);
    readonly ui = inject(UiStore);

    readonly filter = signal('');
    readonly showDialog = signal(false);
    readonly groupMode = signal<GroupMode>('group');
    readonly menuOpen = signal(false);
    readonly menuX = signal(0);
    readonly menuY = signal(0);
    readonly menuItems = computed<ContextMenuItem[]>(() => [
        {
            id: 'group',
            label: 'Group by data source group',
            icon: this.groupMode() === 'group' ? 'check2' : 'folder2',
        },
        {
            id: 'provider',
            label: 'Group by provider',
            icon: this.groupMode() === 'provider' ? 'check2' : 'database',
        },
        {
            id: 'none',
            label: 'No grouping',
            icon: this.groupMode() === 'none' ? 'check2' : 'list-ul',
        },
    ]);

    readonly groups = computed(() => {
        const term = this.filter().trim().toLowerCase();
        const sources = this.dataSource.sources();
        const providers = this.dataSource.providers();
        const filtered = term
            ? sources.filter(
                (source) =>
                    source.name.toLowerCase().includes(term) ||
                    (source.group ?? '').toLowerCase().includes(term),
            )
            : sources;
        if (this.groupMode() === 'none') {
            return [
                {
                    kind: '',
                    label: 'All Data Sources',
                    glyph: 'hdd-network',
                    sources: [...filtered].sort((a, b) => a.name.localeCompare(b.name)),
                },
            ];
        }

        const byGroup = new Map<string, DataSourceSummary[]>();
        for (const source of filtered) {
            const key = this.groupMode() === 'provider'
                ? source.kind
                : source.group?.trim() || source.kind;
            const bucket = byGroup.get(key) ?? [];
            bucket.push(source);
            byGroup.set(key, bucket);
        }
        return Array.from(byGroup, ([key, items]) => {
            const customGroup = this.groupMode() === 'group' ? items[0]?.group?.trim() : '';
            const kind = customGroup ? '' : key;
            return {
                kind,
                label:
                    customGroup ||
                    providers.find((provider) => provider.kind === kind)?.displayName ||
                    kind,
                glyph: customGroup ? 'folder2' : this.icons.glyphFor(kind),
                sources: items.sort((a, b) => a.name.localeCompare(b.name)),
            };
        }).sort((a, b) => a.label.localeCompare(b.label));
    });

    ngOnInit(): void {
        void this.dataSource.refresh();
        void this.dataSource.loadProviders();
    }

    openDialog(): void {
        this.showDialog.set(true);
    }

    openMenu(event: MouseEvent): void {
        const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
        this.menuX.set(rect.right - 210);
        this.menuY.set(rect.bottom + 4);
        this.menuOpen.set(true);
    }

    chooseMenu(id: string): void {
        this.menuOpen.set(false);
        if (id === 'group' || id === 'provider' || id === 'none') {
            this.groupMode.set(id);
        }
    }

    onSaved(): void {
        this.showDialog.set(false);
    }
}
