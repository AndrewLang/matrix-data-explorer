import { Injectable, signal } from '@angular/core';

interface LayoutSnapshot {
    leftPaneWidth: number;
    rightPaneWidth: number;
    rightPaneCollapsed: boolean;
}

@Injectable({ providedIn: 'root' })
export class UiStore {
    private static readonly LEFT_MIN = 200;
    private static readonly LEFT_MAX = 480;
    private static readonly RIGHT_MIN = 240;
    private static readonly RIGHT_MAX = 560;
    private static readonly STORAGE_KEY = 'mde.ui.layout';

    readonly settingsOpen = signal(false);
    readonly paletteOpen = signal(false);
    readonly leftPaneWidth = signal(280);
    readonly rightPaneWidth = signal(360);
    readonly rightPaneCollapsed = signal(false);

    constructor() {
        this.restore();
    }

    resizeLeft(delta: number): void {
        this.leftPaneWidth.update((width) =>
            this.clamp(width + delta, UiStore.LEFT_MIN, UiStore.LEFT_MAX),
        );
        this.persist();
    }

    resizeRight(delta: number): void {
        this.rightPaneWidth.update((width) =>
            this.clamp(width + delta, UiStore.RIGHT_MIN, UiStore.RIGHT_MAX),
        );
        this.persist();
    }

    toggleRightPane(): void {
        this.rightPaneCollapsed.update((collapsed) => !collapsed);
        this.persist();
    }

    private restore(): void {
        const raw = localStorage.getItem(UiStore.STORAGE_KEY);
        if (!raw) {
            return;
        }
        try {
            const snapshot = JSON.parse(raw) as Partial<LayoutSnapshot>;
            if (typeof snapshot.leftPaneWidth === 'number') {
                this.leftPaneWidth.set(
                    this.clamp(snapshot.leftPaneWidth, UiStore.LEFT_MIN, UiStore.LEFT_MAX),
                );
            }
            if (typeof snapshot.rightPaneWidth === 'number') {
                this.rightPaneWidth.set(
                    this.clamp(snapshot.rightPaneWidth, UiStore.RIGHT_MIN, UiStore.RIGHT_MAX),
                );
            }
            if (typeof snapshot.rightPaneCollapsed === 'boolean') {
                this.rightPaneCollapsed.set(snapshot.rightPaneCollapsed);
            }
        } catch {
            localStorage.removeItem(UiStore.STORAGE_KEY);
        }
    }

    private persist(): void {
        const snapshot: LayoutSnapshot = {
            leftPaneWidth: this.leftPaneWidth(),
            rightPaneWidth: this.rightPaneWidth(),
            rightPaneCollapsed: this.rightPaneCollapsed(),
        };
        localStorage.setItem(UiStore.STORAGE_KEY, JSON.stringify(snapshot));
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
