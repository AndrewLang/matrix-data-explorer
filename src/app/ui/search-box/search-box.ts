import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

import { Icon } from '../icon/icon';

@Component({
    selector: 'mtx-search-box',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    templateUrl: './search-box.html',
})
export class SearchBox {
    readonly placeholder = input<string>('Search...');
    readonly value = model<string>('');

    onInput(event: Event): void {
        this.value.set((event.target as HTMLInputElement).value);
    }
}
