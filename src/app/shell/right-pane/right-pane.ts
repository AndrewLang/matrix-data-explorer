import { ChangeDetectionStrategy, Component } from '@angular/core';

import { RowInspector } from '../../row-inspector/row-inspector';

@Component({
    selector: 'app-right-pane',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [RowInspector],
    template: `
    <aside class="right-pane">
      <div class="header">
        <span class="title">Row Details</span>
      </div>
      <div class="body">
        <app-row-inspector />
      </div>
    </aside>
  `,
    styles: [
        `
      .right-pane {
        display: flex;
        flex-direction: column;
        width: var(--rightpane-width);
        border-left: 1px solid var(--color-border);
        background: var(--color-bg-panel);
      }
      .header {
        display: flex;
        align-items: center;
        height: 36px;
        padding: 0 var(--space-3);
        border-bottom: 1px solid var(--color-border);
      }
      .title {
        font-weight: 600;
        color: var(--color-text);
      }
      .body {
        flex: 1;
        overflow: auto;
      }
    `,
    ],
})
export class RightPane { }
