import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { UiStore } from '../../core/ui.store';
import { RowInspector } from '../../row-inspector/row-inspector';
import { IconButton } from '../../ui/icon-button/icon-button';

@Component({
    selector: 'mtx-right-pane',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [RowInspector, IconButton],
    host: { class: 'flex flex-[0_0_auto] min-h-0' },
    template: `
    <aside class="glass-surface chrome-shadow flex flex-col flex-1 min-w-0 border-l border-border">
      <div class="flex items-center justify-between h-[51px] px-5 border-b border-border">
        <span class="font-semibold text-ink text-[15px]">Row Details</span>
        <mtx-icon-button glyph="x" title="Collapse panel" (pressed)="ui.toggleRightPane()" />
      </div>
      <div class="flex-1 overflow-auto">
        <mtx-row-inspector />
      </div>
    </aside>
  `,
})
export class RightPane {
    readonly ui = inject(UiStore);
}
