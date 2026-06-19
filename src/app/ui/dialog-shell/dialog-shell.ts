import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Icon } from '../icon/icon';

@Component({
    selector: 'mtx-dialog-shell',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    host: { class: 'fixed inset-0 z-[100] flex items-center justify-center' },
    templateUrl: './dialog-shell.html',
})
export class DialogShell {
    readonly title = input.required<string>();
    readonly subtitle = input<string>('');
    readonly dismissed = output<void>();
}
