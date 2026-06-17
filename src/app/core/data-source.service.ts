import { Injectable, signal } from '@angular/core';

import {
    ConnectionConfig,
    DataSourceSummary,
    NewDataSource,
    ProviderInfo,
} from '../models/data-source';
import { IpcService } from './ipc.service';

@Injectable({ providedIn: 'root' })
export class DataSourceService {
    private readonly providerState = signal<ProviderInfo[]>([]);
    private readonly sourceState = signal<DataSourceSummary[]>([]);

    readonly providers = this.providerState.asReadonly();
    readonly sources = this.sourceState.asReadonly();

    constructor(private readonly ipc: IpcService) { }

    async loadProviders(): Promise<ProviderInfo[]> {
        const providers = await this.ipc.call<ProviderInfo[]>('list_providers');
        this.providerState.set(providers);
        return providers;
    }

    async refresh(): Promise<DataSourceSummary[]> {
        const sources = await this.ipc.call<DataSourceSummary[]>('list_data_sources');
        this.sourceState.set(sources);
        return sources;
    }

    async add(input: NewDataSource): Promise<DataSourceSummary> {
        const summary = await this.ipc.call<DataSourceSummary>('add_data_source', { input });
        await this.refresh();
        return summary;
    }

    test(kind: string, config: ConnectionConfig): Promise<void> {
        return this.ipc.call<void>('test_data_source', { kind, config });
    }
}
