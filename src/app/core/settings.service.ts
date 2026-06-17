import { Injectable, signal } from '@angular/core';

import { Settings } from '../models/settings';
import { IpcService } from './ipc.service';

@Injectable({ providedIn: 'root' })
export class SettingsService {
    private readonly state = signal<Settings | null>(null);

    readonly settings = this.state.asReadonly();

    constructor(private readonly ipc: IpcService) { }

    async load(): Promise<Settings> {
        const settings = await this.ipc.call<Settings>('get_settings');
        this.state.set(settings);
        return settings;
    }

    async save(settings: Settings): Promise<void> {
        await this.ipc.call<void>('update_settings', { settings });
        this.state.set(settings);
    }
}
