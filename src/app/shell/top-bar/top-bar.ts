import { ChangeDetectionStrategy, Component, output } from '@angular/core';

import { IconButton } from '../../ui/icon-button/icon-button';

@Component({
    selector: 'app-top-bar',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [IconButton],
    template: `
    <header class="top-bar">
      <div class="brand">
        <span class="logo">◧</span>
        <span class="name">Matrix Data Explorer</span>
      </div>
      <app-icon-button glyph="⚙" title="Settings" (pressed)="openSettings.emit()" />
    </header>
  `,
    styles: [
        `
      .top-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: var(--topbar-height);
        padding: 0 var(--space-3);
        border-bottom: 1px solid var(--color-border);
        background: var(--color-bg-elevated);
      }
      .brand {
        display: flex;
        align-items: center;
        gap: var(--space-2);
      }
      .logo {
        color: var(--color-accent);
        font-size: 16px;
      }
      .name {
        font-weight: 600;
        color: var(--color-text);
      }
    `,
    ],
})
export class TopBar {
    readonly openSettings = output<void>();
}
