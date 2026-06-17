import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
    selector: 'app-icon',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<i class="bi bi-{{ name() }}" aria-hidden="true"></i>`,
    styles: [
        `
      :host {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        line-height: 1;
      }
      i {
        font-size: inherit;
        line-height: 1;
      }
    `,
    ],
})
export class Icon {
    readonly name = input.required<string>();
}
