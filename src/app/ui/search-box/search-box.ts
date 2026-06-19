import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

import { Icon } from '../icon/icon';

@Component({
    selector: 'mtx-search-box',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    template: `
    <div class="flex items-center gap-2 h-[34px] px-2.5 rounded-md border border-border bg-field focus-within:border-accent">
      <mtx-icon class="text-faint" name="search" />
      <input
        type="text"
        class="flex-1 min-w-0 border-none bg-transparent text-ink font-ui text-[13px] outline-none placeholder:text-faint"
        [placeholder]="placeholder()"
        [value]="value()"
        (input)="onInput($event)"
      />
    </div>
  `,
})
export class SearchBox {
    readonly placeholder = input<string>('Search...');
    readonly value = model<string>('');

    onInput(event: Event): void {
        this.value.set((event.target as HTMLInputElement).value);
    }
}
