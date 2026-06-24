import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { Icon } from '../icon/icon';

@Component({
    selector: 'mtx-empty-state',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    host: { class: 'flex flex-1 min-w-0 min-h-0' },
    templateUrl: './empty-state.html',
})
export class EmptyState {
    readonly glyph = input<string>('grid-4x4');
    readonly title = input.required<string>();
    readonly hint = input<string>('');
}
