import { ChangeDetectionStrategy, Component } from '@angular/core';

import { EmptyState } from '../../ui/empty-state/empty-state';

@Component({
    selector: 'app-center',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [EmptyState],
    template: `
    <main class="center">
      <div class="tab-strip">
        <span class="placeholder">No open tabs</span>
      </div>
      <div class="content">
        <app-empty-state
          glyph="⚡"
          title="Nothing open"
          hint="Open a table or start a query to begin."
        />
      </div>
    </main>
  `,
    styles: [
        `
      .center {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-width: 0;
        background: var(--color-bg);
      }
      .tab-strip {
        display: flex;
        align-items: center;
        height: 36px;
        padding: 0 var(--space-3);
        border-bottom: 1px solid var(--color-border);
        background: var(--color-bg-elevated);
      }
      .placeholder {
        color: var(--color-text-faint);
        font-size: 12px;
      }
      .content {
        flex: 1;
        overflow: auto;
      }
    `,
    ],
})
export class Center { }
