import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { AppHealthService } from '../../core/app-health.service';

@Component({
    selector: 'app-status-bar',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <footer class="status-bar">
      <span class="segment">{{ backendStatus() }}</span>
      <span class="spacer"></span>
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
    `,
    ],
})
export class StatusBar {
    private readonly health = inject(AppHealthService);

    readonly backendStatus = computed(() => {
        const report = this.health.report();
        if (!report) {
            return 'Connecting to backend...';
        }
        return `${report.appName} • backend ${report.status} • v${report.version}`;
    });
}
