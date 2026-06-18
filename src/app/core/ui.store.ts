import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class UiStore {
    private static readonly LEFT_MIN = 200;
    private static readonly LEFT_MAX = 480;
    private static readonly RIGHT_MIN = 240;
    private static readonly RIGHT_MAX = 560;

    readonly settingsOpen = signal(false);
    readonly paletteOpen = signal(false);
    readonly leftPaneWidth = signal(280);
    readonly rightPaneWidth = signal(360);
    readonly rightPaneCollapsed = signal(false);

    resizeLeft(delta: number): void {
        this.leftPaneWidth.update((width) =>
            this.clamp(width + delta, UiStore.LEFT_MIN, UiStore.LEFT_MAX),
        );
    }

    resizeRight(delta: number): void {
        this.rightPaneWidth.update((width) =>
            this.clamp(width + delta, UiStore.RIGHT_MIN, UiStore.RIGHT_MAX),
        );
    }

    toggleRightPane(): void {
        this.rightPaneCollapsed.update((collapsed) => !collapsed);
    }

    private clamp(value: number, min: number, max: number): number {
        return Math.min(max, Math.max(min, value));
    }

    openSettings(): void {
        this.settingsOpen.set(true);
    }

    closeSettings(): void {
        this.settingsOpen.set(false);
    }

    togglePalette(): void {
        this.paletteOpen.update((open) => !open);
    }

    closePalette(): void {
        this.paletteOpen.set(false);
    }
}
