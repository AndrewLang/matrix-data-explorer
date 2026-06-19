import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { UiStore } from '../../core/ui.store';
import { RowInspector } from '../../row-inspector/row-inspector';
import { IconButton } from '../../ui/icon-button/icon-button';

@Component({
    selector: 'mtx-right-pane',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [RowInspector, IconButton],
    host: { class: 'flex flex-[0_0_auto] min-h-0 min-w-0 max-w-[560px]' },
    templateUrl: './right-pane.html',
})
export class RightPane {
    readonly ui = inject(UiStore);
}
