import { Injectable, signal } from '@angular/core';

import { DEFAULT_SETTINGS, Settings } from '../models/settings';
import { IpcService } from './ipc.service';

@Injectable({ providedIn: 'root' })
export class SettingsService {
    private readonly state = signal<Settings | null>(null);

    readonly settings = this.state.asReadonly();

    constructor(private readonly ipc: IpcService) { }

    async load(): Promise<Settings> {
        const settings = this.normalize(await this.ipc.call<Settings>('get_settings'));
        this.state.set(settings);
        this.apply(settings);
        return settings;
    }

    async save(settings: Settings): Promise<void> {
        const normalized = this.normalize(settings);
        await this.ipc.call<void>('update_settings', { settings: normalized });
        this.state.set(normalized);
        this.apply(normalized);
    }

    private apply(settings: Settings): void {
        const root = document.documentElement;
        root.dataset['theme'] = settings.appearance.theme.toLowerCase();
        root.dataset['density'] = settings.appearance.density.toLowerCase();
    }

    private normalize(settings: Settings): Settings {
        const merged: Settings = {
            general: { ...DEFAULT_SETTINGS.general, ...settings.general },
            appearance: { ...DEFAULT_SETTINGS.appearance, ...settings.appearance },
            workspace: { ...DEFAULT_SETTINGS.workspace, ...settings.workspace },
            data: { ...DEFAULT_SETTINGS.data, ...settings.data },
        };
        merged.appearance.theme = this.option(
            merged.appearance.theme,
            ['Dark', 'Light'],
            DEFAULT_SETTINGS.appearance.theme,
        );
        merged.appearance.density = this.option(
            merged.appearance.density,
            ['Comfortable', 'Compact'],
            DEFAULT_SETTINGS.appearance.density,
        );
        return merged;
    }

    private option(value: string, allowed: string[], fallback: string): string {
        const found = allowed.find((item) => item.toLowerCase() === String(value).toLowerCase());
        return found ?? fallback;
    }
}
