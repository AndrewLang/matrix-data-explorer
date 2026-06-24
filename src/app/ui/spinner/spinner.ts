import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type SpinnerSize = 'sm' | 'md' | 'lg';

@Component({
    selector: 'mtx-spinner',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'inline-flex items-center justify-center leading-none' },
    templateUrl: './spinner.html',
})
export class Spinner {
    readonly size = input<SpinnerSize>('md');
    readonly color = input<string>('currentColor');
    readonly label = input<string>('Loading');

    readonly diameter = computed(() => {
        switch (this.size()) {
            case 'sm':
                return 14;
            case 'lg':
                return 28;
            default:
                return 20;
        }
    });
}
