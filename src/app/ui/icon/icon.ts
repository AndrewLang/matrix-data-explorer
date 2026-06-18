import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
    selector: 'mtx-icon',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'inline-flex items-center justify-center leading-none' },
    template: `
    @if (name() === 'elephant') {
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="w-[1.2em] h-[1.2em]"
        aria-hidden="true"
      >
        <path d="M9 6.2C5.4 4.3 1.8 5.9 1.8 10.4c0 3.4 2.4 5 4.9 4.5" />
        <path d="M15 6.2c3.6-1.9 7.2-.3 7.2 4.2 0 3.4-2.4 5-4.9 4.5" />
        <path d="M6.7 12.5a5.3 5.3 0 0 1 10.6 0v3.2" />
        <path d="M12 14.8v3.4c0 1.9 1.3 3.2 3.1 3.2 1.3 0 2.2-.7 2.2-1.9" />
        <path d="M8.8 15.8l-1.1 2.1" />
        <path d="M15.2 15.8l1.1 2.1" />
        <path d="M9.8 11h.01" />
        <path d="M14.2 11h.01" />
      </svg>
    } @else {
      <i class="bi bi-{{ name() }} leading-none" aria-hidden="true"></i>
    }
  `,
})
export class Icon {
    readonly name = input.required<string>();
}
