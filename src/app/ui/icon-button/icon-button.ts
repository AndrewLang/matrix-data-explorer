import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Icon } from '../icon/icon';

@Component({
    selector: 'app-icon-button',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    template: `
    <button
      type="button"
      class="icon-button"
      [class.active]="active()"
      [attr.title]="title()"
      [disabled]="disabled()"
      (click)="pressed.emit()"
    >
      <app-icon class="glyph" [name]="glyph()" />
      @if (label()) {
        <span class="label">{{ label() }}</span>
      }
    </button>
  `,
    styles: [
        `
      .icon-button {
        display: inline-flex;
        align-items: center;
        gap: var(--space-2);
        height: 28px;
        padding: 0 var(--space-2);
        border: 1px solid transparent;
        border-radius: var(--radius);
        background: transparent;
        color: var(--color-text-muted);
        font-family: var(--font-ui);
        font-size: 13px;
        cursor: pointer;
      }
      .icon-button:hover:not(:disabled) {
        background: var(--color-bg-hover);
        color: var(--color-text);
      }
      .icon-button.active {
        background: var(--color-bg-active);
        color: var(--color-accent);
      }
      .icon-button:disabled {
        opacity: 0.45;
        cursor: default;
      }
      .glyph {
        font-size: 14px;
        line-height: 1;
      }
    `,
    ],
})
export class IconButton {
    readonly glyph = input.required<string>();
    readonly label = input<string>('');
    readonly title = input<string>('');
    readonly active = input<boolean>(false);
    readonly disabled = input<boolean>(false);
    readonly pressed = output<void>();
}
