import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { Icon } from '../icon/icon';

@Component({
    selector: 'mtx-empty-state',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    host: { class: 'flex flex-1 min-w-0 min-h-0' },
    template: `
    <div class="flex flex-1 flex-col items-center justify-center gap-2 h-full p-6 text-faint text-center">
      <mtx-icon class="text-[32px] opacity-60" [name]="glyph()" />
      <div class="text-muted text-sm">{{ title() }}</div>
      @if (hint()) {
        <div class="text-xs">{{ hint() }}</div>
      }
    </div>
  `,
})
export class EmptyState {
    readonly glyph = input<string>('grid-3x3');
    readonly title = input.required<string>();
    readonly hint = input<string>('');
}
