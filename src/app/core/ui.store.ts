import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class UiStore {
    readonly settingsOpen = signal(false);
    readonly paletteOpen = signal(false);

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
