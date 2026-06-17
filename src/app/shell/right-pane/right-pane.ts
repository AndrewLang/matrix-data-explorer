import { ChangeDetectionStrategy, Component } from '@angular/core';

import { RowInspector } from '../../row-inspector/row-inspector';

@Component({
    selector: 'app-right-pane',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [RowInspector],
    host: { class: 'flex flex-[0_0_var(--rightpane-width)] min-h-0' },
    template: `
    <aside class="flex flex-col flex-1 min-w-0 border-l border-border bg-panel">
      <div class="flex items-center h-9 px-3 border-b border-border">
        <span class="font-semibold text-ink">Row Details</span>
      </div>
      <div class="flex-1 overflow-auto">
        <app-row-inspector />
      </div>
    </aside>
  `,
})
export class RightPane { }
