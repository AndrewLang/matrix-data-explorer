import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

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
