import { Injectable, signal } from '@angular/core';

import { HealthReport } from '../models/health';
import { IpcService } from './ipc.service';

@Injectable({ providedIn: 'root' })
export class AppHealthService {
    private readonly state = signal<HealthReport | null>(null);

    readonly report = this.state.asReadonly();

    constructor(private readonly ipc: IpcService) { }

    async refresh(): Promise<void> {
        const report = await this.ipc.call<HealthReport>('ping');
        this.state.set(report);
    }
}
