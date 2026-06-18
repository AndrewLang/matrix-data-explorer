import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { UiStore } from '../../core/ui.store';
import { RowInspector } from '../../row-inspector/row-inspector';
import { IconButton } from '../../ui/icon-button/icon-button';

@Component({
    selector: 'app-right-pane',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [RowInspector, IconButton],
    host: { class: 'flex flex-[0_0_auto] min-h-0' },
    template: `
    <aside class="flex flex-col flex-1 min-w-0 border-l border-border bg-panel">
      <div class="flex items-center justify-between h-9 px-3 border-b border-border">
        <span class="font-semibold text-ink">Row Details</span>
        <app-icon-button glyph="layout-sidebar-inset-reverse" title="Collapse panel" (pressed)="ui.toggleRightPane()" />
      </div>
      <div class="flex-1 overflow-auto">
        <app-row-inspector />
      </div>
    </aside>
  `,
})
export class RightPane {
    readonly ui = inject(UiStore);
}
