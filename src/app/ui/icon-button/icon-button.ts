import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Icon } from '../icon/icon';

@Component({
    selector: 'app-icon-button',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    template: `
    <button
      type="button"
      class="inline-flex items-center gap-2 h-7 px-2 rounded-md border border-transparent bg-transparent text-muted font-ui cursor-pointer text-[13px] enabled:hover:bg-hover enabled:hover:text-ink disabled:opacity-45 disabled:cursor-default"
      [class.bg-active]="active()"
      [class.text-accent]="active()"
      [attr.title]="title()"
      [disabled]="disabled()"
      (click)="pressed.emit()"
    >
      <app-icon class="text-[14px] leading-none" [name]="glyph()" />
      @if (label()) {
        <span>{{ label() }}</span>
      }
    </button>
  `,
})
export class IconButton {
    readonly glyph = input.required<string>();
    readonly label = input<string>('');
    readonly title = input<string>('');
    readonly active = input<boolean>(false);
    readonly disabled = input<boolean>(false);
    readonly pressed = output<void>();
}
