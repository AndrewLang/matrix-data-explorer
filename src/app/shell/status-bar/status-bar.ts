import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { DataSourceService } from '../../core/data-source.service';
import { ExecutionStatusStore } from '../../core/execution-status.store';
import { WorkspaceStore } from '../../core/workspace.store';

@Component({
    selector: 'mtx-status-bar',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <footer class="glass-surface-soft flex items-center gap-2.5 h-[var(--statusbar-height)] px-3 border-t border-border text-xs text-muted">
      @if (activeSource()) {
        <span class="h-3 w-3 rounded-full bg-success"></span>
        <span>{{ activeSource()!.name }}</span>
        <span class="text-faint">{{ engine() }}</span>
      } @else {
        <span class="text-faint">No active source</span>
      }
      <span class="flex-1"></span>
      <span
        [class.text-warning]="status().kind === 'running'"
        [class.text-success]="status().kind === 'success'"
        [class.text-danger]="status().kind === 'error'"
        >{{ status().message }}</span
      >
      <span class="px-2 py-0.5 rounded border border-border bg-field text-muted">UTF-8</span>
      <span class="px-2 py-0.5 rounded border border-border bg-field text-muted">UTC</span>
    </footer>
  `,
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
