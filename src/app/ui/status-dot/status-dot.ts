import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type ConnectionState = 'connected' | 'disconnected' | 'connecting' | 'error';

@Component({
    selector: 'mtx-status-dot',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: ` <span class="inline-block w-2.5 h-2.5 rounded-full shrink-0" [style.background]="color()" [attr.title]="state()"></span> `,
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
                return 'var(--color-faint)';
        }
    });
}
