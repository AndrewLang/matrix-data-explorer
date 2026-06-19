import { ChangeDetectionStrategy, Component, OnInit, output, signal } from '@angular/core';
import { getCurrentWindow } from '@tauri-apps/api/window';

import { IconButton } from '../../ui/icon-button/icon-button';
import { Icon } from '../../ui/icon/icon';

@Component({
    selector: 'mtx-top-bar',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [IconButton, Icon],
    template: `
    <header
      class="glass-surface-soft chrome-shadow flex items-center justify-between h-[var(--topbar-height)] pl-3 border-b border-border select-none"
      data-tauri-drag-region
    >
      <div class="flex items-center gap-2.5" data-tauri-drag-region>
        <mtx-icon class="text-accent text-[18px]" name="database" />
        <span class="font-semibold text-ink text-[13px]">Matrix Data Explorer</span>
      </div>
      <div class="flex items-center gap-2 h-full">
        <mtx-icon-button glyph="gear" title="Settings" (pressed)="openSettings.emit()" />
        <div class="h-6 w-px bg-border"></div>
        <div class="flex items-stretch h-full">
          <button
            class="flex items-center justify-center w-[46px] h-full border-none bg-transparent text-muted cursor-pointer hover:bg-hover hover:text-ink"
            title="Minimize"
            (click)="minimize()"
          >
            <mtx-icon name="dash-lg" />
          </button>
          <button
            class="flex items-center justify-center w-[46px] h-full border-none bg-transparent text-muted cursor-pointer hover:bg-hover hover:text-ink"
            [title]="maximized() ? 'Restore' : 'Maximize'"
            (click)="toggleMaximize()"
          >
            <mtx-icon [name]="maximized() ? 'window-stack' : 'square'" />
          </button>
          <button
            class="flex items-center justify-center w-[46px] h-full border-none bg-transparent text-muted cursor-pointer hover:bg-danger hover:text-white"
            title="Close"
            (click)="close()"
          >
            <mtx-icon name="x-lg" />
          </button>
        </div>
      </div>
    </header>
  `,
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
