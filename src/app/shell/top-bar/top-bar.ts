import { ChangeDetectionStrategy, Component, OnInit, output, signal } from '@angular/core';
import { getCurrentWindow } from '@tauri-apps/api/window';

import { IconButton } from '../../ui/icon-button/icon-button';
import { Icon } from '../../ui/icon/icon';

@Component({
    selector: 'mtx-top-bar',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [IconButton, Icon],
    templateUrl: './top-bar.html',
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
