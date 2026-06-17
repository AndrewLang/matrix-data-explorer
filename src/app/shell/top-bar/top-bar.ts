import { ChangeDetectionStrategy, Component, OnInit, output, signal } from '@angular/core';
import { getCurrentWindow } from '@tauri-apps/api/window';

import { IconButton } from '../../ui/icon-button/icon-button';
import { Icon } from '../../ui/icon/icon';

@Component({
    selector: 'app-top-bar',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [IconButton, Icon],
    template: `
    <header class="top-bar" data-tauri-drag-region>
      <div class="brand" data-tauri-drag-region>
        <app-icon class="logo" name="grid-3x3-gap-fill" />
        <span class="name">Matrix Data Explorer</span>
      </div>
      <div class="actions">
        <app-icon-button glyph="gear" title="Settings" (pressed)="openSettings.emit()" />
        <div class="window-controls">
          <button class="win-btn" title="Minimize" (click)="minimize()">
            <app-icon name="dash-lg" />
          </button>
          <button
            class="win-btn"
            [title]="maximized() ? 'Restore' : 'Maximize'"
            (click)="toggleMaximize()"
          >
            <app-icon [name]="maximized() ? 'window-stack' : 'square'" />
          </button>
          <button class="win-btn close" title="Close" (click)="close()">
            <app-icon name="x-lg" />
          </button>
        </div>
      </div>
    </header>
  `,
    styles: [
        `
      .top-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: var(--topbar-height);
        padding: 0 0 0 var(--space-3);
        border-bottom: 1px solid var(--color-border);
        background: var(--color-bg-elevated);
        user-select: none;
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
      .actions {
        display: flex;
        align-items: center;
        gap: var(--space-2);
        height: 100%;
      }
      .window-controls {
        display: flex;
        align-items: stretch;
        height: 100%;
      }
      .win-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 46px;
        height: 100%;
        border: none;
        background: transparent;
        color: var(--color-text-muted);
        cursor: pointer;
      }
      .win-btn:hover {
        background: var(--color-bg-hover);
        color: var(--color-text);
      }
      .win-btn.close:hover {
        background: var(--color-danger);
        color: #ffffff;
      }
    `,
    ],
})
export class TopBar implements OnInit {
    readonly openSettings = output<void>();

    private readonly appWindow = getCurrentWindow();

    readonly maximized = signal(false);

    async ngOnInit(): Promise<void> {
        this.maximized.set(await this.appWindow.isMaximized());
        await this.appWindow.onResized(async () => {
            this.maximized.set(await this.appWindow.isMaximized());
        });
    }

    minimize(): void {
        void this.appWindow.minimize();
    }

    toggleMaximize(): void {
        void this.appWindow.toggleMaximize();
    }

    close(): void {
        void this.appWindow.close();
    }
}
