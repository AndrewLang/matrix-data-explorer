import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { DataSourceService } from '../../core/data-source.service';
import { ExecutionStatusStore } from '../../core/execution-status.store';
import { WorkspaceStore } from '../../core/workspace.store';

@Component({
    selector: 'app-status-bar',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <footer class="status-bar">
      @if (activeSource()) {
        <span class="segment">{{ activeSource()!.name }}</span>
        <span class="segment muted">{{ engine() }}</span>
      } @else {
        <span class="segment muted">No active source</span>
      }
      <span class="spacer"></span>
      <span class="segment status" [class]="status().kind">{{ status().message }}</span>
      <span class="segment muted">UTF-8</span>
      <span class="segment muted">UTC</span>
    </footer>
  `,
    styles: [
        `
      .status-bar {
        display: flex;
        align-items: center;
        gap: var(--space-3);
        height: var(--statusbar-height);
        padding: 0 var(--space-3);
        border-top: 1px solid var(--color-border);
        background: var(--color-bg-elevated);
        font-size: 12px;
        color: var(--color-text-muted);
      }
      .spacer {
        flex: 1;
      }
      .muted {
        color: var(--color-text-faint);
      }
      .status.running {
        color: var(--color-warning);
      }
      .status.success {
        color: var(--color-success);
      }
      .status.error {
        color: var(--color-danger);
      }
    `,
    ],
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
