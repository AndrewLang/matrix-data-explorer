import { ChangeDetectionStrategy, Component, OnInit, inject, output, signal } from '@angular/core';
import { getCurrentWindow } from '@tauri-apps/api/window';

import { IpcService } from '../../core/ipc.service';
import { UiStore } from '../../core/ui.store';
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

    private readonly sponsorUrl = 'https://github.com/sponsors/AndrewLang';
    private readonly appWindow = getCurrentWindow();
    private readonly ipc = inject(IpcService);
    readonly ui = inject(UiStore);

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

    async openSponsors(): Promise<void> {
        try {
            await this.ipc.call<void>('open_sponsor_url');
        } catch {
            window.open(this.sponsorUrl, '_blank', 'noopener,noreferrer');
        }
    }
}
