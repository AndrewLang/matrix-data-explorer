import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    computed,
    inject,
    signal,
} from '@angular/core';

import { DataSourceService } from '../../core/data-source.service';
import { ExecutionStatusStore } from '../../core/execution-status.store';
import { WorkspaceStore } from '../../core/workspace.store';

@Component({
    selector: 'mtx-status-bar',
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './status-bar.html',
})
export class StatusBar {
    private readonly workspace = inject(WorkspaceStore);
    private readonly dataSource = inject(DataSourceService);
    private readonly execution = inject(ExecutionStatusStore);

    readonly status = this.execution.status;

    private readonly now = signal(new Date());

    readonly utcTime = computed(() => {
        const date = this.now();
        const year = date.getUTCFullYear();
        const month = this.pad(date.getUTCMonth() + 1);
        const day = this.pad(date.getUTCDate());
        const hours = this.pad(date.getUTCHours());
        const minutes = this.pad(date.getUTCMinutes());
        const seconds = this.pad(date.getUTCSeconds());
        return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
    });

    constructor() {
        const timer = setInterval(() => this.now.set(new Date()), 1000);
        inject(DestroyRef).onDestroy(() => clearInterval(timer));
    }

    private pad(value: number): string {
        return value.toString().padStart(2, '0');
    }

    readonly activeSource = computed(() => {
        const sourceId = this.workspace.activeTab()?.sourceId;
        if (!sourceId) {
            return null;
        }
        return this.dataSource.sources().find((source) => source.id === sourceId) ?? null;
    });

    readonly engine = computed(() => {
        const kind = this.activeSource()?.kind ?? '';
        return (
            this.dataSource.providers().find((provider) => provider.kind === kind)?.displayName ??
            kind
        );
    });
}
