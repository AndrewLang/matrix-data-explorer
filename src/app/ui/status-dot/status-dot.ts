import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type ConnectionState = 'connected' | 'disconnected' | 'connecting' | 'error';

@Component({
    selector: 'app-status-dot',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: ` <span class="dot" [style.background]="color()" [attr.title]="state()"></span> `,
    styles: [
        `
      .dot {
        display: inline-block;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex: 0 0 auto;
      }
    `,
    ],
})
export class StatusDot {
    readonly state = input.required<ConnectionState>();

    readonly color = computed(() => {
        switch (this.state()) {
            case 'connected':
                return 'var(--color-success)';
            case 'connecting':
                return 'var(--color-warning)';
            case 'error':
                return 'var(--color-danger)';
            default:
                return 'var(--color-text-faint)';
        }
    });
}
