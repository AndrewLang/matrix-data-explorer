import { Injectable, signal } from '@angular/core';

import { VaultStatus } from '../models/vault';
import { IpcService } from './ipc.service';

@Injectable({ providedIn: 'root' })
export class VaultService {
    private readonly state = signal<VaultStatus | null>(null);

    readonly status = this.state.asReadonly();

    constructor(private readonly ipc: IpcService) { }

    async refresh(): Promise<VaultStatus> {
        const status = await this.ipc.call<VaultStatus>('vault_status');
        this.state.set(status);
        return status;
    }

    async initialize(masterPassword: string): Promise<void> {
        await this.ipc.call<void>('initialize_vault', { masterPassword });
        await this.refresh();
    }

    async unlock(masterPassword: string): Promise<void> {
        await this.ipc.call<void>('unlock_vault', { masterPassword });
        await this.refresh();
    }

    async ensureReady(masterPassword: string): Promise<void> {
        const status = await this.refresh();
        if (status === 'uninitialized') {
            await this.initialize(masterPassword);
        } else if (status === 'locked') {
            await this.unlock(masterPassword);
        }
    }
}
