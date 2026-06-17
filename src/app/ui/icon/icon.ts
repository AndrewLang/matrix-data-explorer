import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
    selector: 'app-icon',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'inline-flex items-center justify-center leading-none' },
    template: `<i class="bi bi-{{ name() }} leading-none" aria-hidden="true"></i>`,
})
export class Icon {
    readonly name = input.required<string>();
}
