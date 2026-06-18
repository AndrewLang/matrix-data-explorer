import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Icon } from '../icon/icon';

@Component({
    selector: 'mtx-dialog-shell',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    host: { class: 'fixed inset-0 z-[100] flex items-center justify-center' },
    template: `
    <div class="absolute inset-0 bg-[rgba(1,4,9,0.6)]" (click)="dismissed.emit()"></div>
    <div
      class="relative flex flex-col w-[760px] max-w-[calc(100vw-48px)] max-h-[calc(100vh-80px)] bg-panel border border-border rounded-lg shadow-[0_16px_48px_rgba(1,4,9,0.5)]"
      role="dialog"
    >
      <header class="flex items-start justify-between p-4 border-b border-border">
        <div class="titles">
          <h3 class="m-0 text-base text-ink">{{ title() }}</h3>
          @if (subtitle()) {
            <p class="mt-1 text-xs text-muted">{{ subtitle() }}</p>
          }
        </div>
        <button
          type="button"
          class="border-none bg-transparent text-muted text-[14px] cursor-pointer hover:text-ink"
          (click)="dismissed.emit()"
        >
          <mtx-icon name="x-lg" />
        </button>
      </header>
      <div class="flex-1 min-h-0 overflow-auto p-4">
        <ng-content></ng-content>
      </div>
      <footer class="flex items-center gap-2 px-4 py-3 border-t border-border">
        <ng-content select="[footer]"></ng-content>
      </footer>
    </div>
  `,
})
export class DialogShell {
    readonly title = input.required<string>();
    readonly subtitle = input<string>('');
    readonly dismissed = output<void>();
}
