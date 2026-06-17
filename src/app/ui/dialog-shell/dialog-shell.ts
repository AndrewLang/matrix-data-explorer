import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Icon } from '../icon/icon';

@Component({
    selector: 'app-dialog-shell',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    template: `
    <div class="backdrop" (click)="dismissed.emit()"></div>
    <div class="dialog" role="dialog">
      <header class="dialog-header">
        <div class="titles">
          <h3 class="title">{{ title() }}</h3>
          @if (subtitle()) {
            <p class="subtitle">{{ subtitle() }}</p>
          }
        </div>
        <button type="button" class="close" (click)="dismissed.emit()">
          <app-icon name="x-lg" />
        </button>
      </header>
      <div class="dialog-body">
        <ng-content></ng-content>
      </div>
      <footer class="dialog-footer">
        <ng-content select="[footer]"></ng-content>
      </footer>
    </div>
  `,
    styleUrl: './dialog-shell.scss',
})
export class DialogShell {
    readonly title = input.required<string>();
    readonly subtitle = input<string>('');
    readonly dismissed = output<void>();
}
