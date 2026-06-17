import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
    selector: 'app-empty-state',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <div class="empty-state">
      <div class="glyph">{{ glyph() }}</div>
      <div class="title">{{ title() }}</div>
      @if (hint()) {
        <div class="hint">{{ hint() }}</div>
      }
    </div>
  `,
    styles: [
        `
      :host {
        display: flex;
        flex: 1;
        min-width: 0;
        min-height: 0;
      }
      .empty-state {
        display: flex;
        flex: 1;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: var(--space-2);
        height: 100%;
        padding: var(--space-5);
        color: var(--color-text-faint);
        text-align: center;
      }
      .glyph {
        font-size: 32px;
        opacity: 0.6;
      }
      .title {
        color: var(--color-text-muted);
        font-size: 14px;
      }
      .hint {
        font-size: 12px;
      }
    `,
    ],
})
export class EmptyState {
    readonly glyph = input<string>('◇');
    readonly title = input.required<string>();
    readonly hint = input<string>('');
}
