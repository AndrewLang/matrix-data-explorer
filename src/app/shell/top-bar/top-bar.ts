import { ChangeDetectionStrategy, Component, OnInit, output, signal } from '@angular/core';
import { getCurrentWindow } from '@tauri-apps/api/window';

import { IconButton } from '../../ui/icon-button/icon-button';

@Component({
    selector: 'app-top-bar',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [IconButton],
    template: `
    <header class="top-bar" data-tauri-drag-region>
      <div class="brand" data-tauri-drag-region>
        <span class="logo">◧</span>
        <span class="name">Matrix Data Explorer</span>
      </div>
      <div class="actions">
        <app-icon-button glyph="⚙" title="Settings" (pressed)="openSettings.emit()" />
        <div class="window-controls">
          <button class="win-btn" title="Minimize" (click)="minimize()">
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
              <rect x="1.5" y="5.5" width="9" height="1" fill="currentColor" />
            </svg>
          </button>
          <button
            class="win-btn"
            [title]="maximized() ? 'Restore' : 'Maximize'"
            (click)="toggleMaximize()"
          >
            @if (maximized()) {
              <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                <rect x="2" y="3.5" width="6.5" height="6.5" fill="none" stroke="currentColor" stroke-width="1" />
                <path d="M4 3.5 V2 H10 V8 H8.5" fill="none" stroke="currentColor" stroke-width="1" />
              </svg>
            } @else {
              <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                <rect x="2" y="2" width="8" height="8" fill="none" stroke="currentColor" stroke-width="1" />
              </svg>
            }
          </button>
          <button class="win-btn close" title="Close" (click)="close()">
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
              <path d="M2 2 L10 10 M10 2 L2 10" stroke="currentColor" stroke-width="1.1" />
            </svg>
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
