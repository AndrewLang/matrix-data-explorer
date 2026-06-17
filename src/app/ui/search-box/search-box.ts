import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

import { Icon } from '../icon/icon';

@Component({
    selector: 'app-search-box',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    template: `
    <div class="search-box">
      <app-icon class="glyph" name="search" />
      <input
        type="text"
        [placeholder]="placeholder()"
        [value]="value()"
        (input)="onInput($event)"
      />
    </div>
  `,
    styles: [
        `
      .search-box {
        display: flex;
        align-items: center;
        gap: var(--space-2);
        height: 30px;
        padding: 0 var(--space-2);
        border: 1px solid var(--color-border);
        border-radius: var(--radius);
        background: var(--color-bg-panel);
      }
      .search-box:focus-within {
        border-color: var(--color-accent);
      }
      .glyph {
        color: var(--color-text-faint);
      }
      input {
        flex: 1;
        min-width: 0;
        border: none;
        background: transparent;
        color: var(--color-text);
        font-family: var(--font-ui);
        font-size: 13px;
        outline: none;
      }
      input::placeholder {
        color: var(--color-text-faint);
      }
    `,
    ],
})
export class SearchBox {
    readonly placeholder = input<string>('Search...');
    readonly value = model<string>('');

    onInput(event: Event): void {
        this.value.set((event.target as HTMLInputElement).value);
    }
}
