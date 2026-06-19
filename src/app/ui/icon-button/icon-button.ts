import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Icon } from '../icon/icon';

@Component({
    selector: 'mtx-icon-button',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    templateUrl: './icon-button.html',
})
export class IconButton {
    readonly glyph = input.required<string>();
    readonly label = input<string>('');
    readonly title = input<string>('');
    readonly active = input<boolean>(false);
    readonly disabled = input<boolean>(false);
    readonly pressed = output<void>();
}
