import { Injectable, signal } from '@angular/core';

import {
    ConnectionConfig,
    DataSourceDetail,
    DataSourceSummary,
    NewDataSource,
    ProviderInfo,
} from '../models/data-source';
import { QueryResult } from '../models/query';
import { TreeNode } from '../models/tree';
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

    getDetail(sourceId: string): Promise<DataSourceDetail> {
        return this.ipc.call<DataSourceDetail>('get_data_source', { sourceId });
    }

    async update(sourceId: string, input: NewDataSource): Promise<DataSourceSummary> {
        const summary = await this.ipc.call<DataSourceSummary>('update_data_source', {
            sourceId,
            input,
        });
        await this.refresh();
        return summary;
    }

    async remove(sourceId: string): Promise<void> {
        await this.ipc.call<void>('remove_data_source', { sourceId });
        await this.refresh();
    }

    test(kind: string, config: ConnectionConfig): Promise<void> {
        return this.ipc.call<void>('test_data_source', { kind, config });
    }

    connect(sourceId: string): Promise<void> {
        return this.ipc.call<void>('connect_data_source', { sourceId });
    }

    disconnect(sourceId: string): Promise<void> {
        return this.ipc.call<void>('disconnect_data_source', { sourceId });
    }

    getTree(sourceId: string, nodePath: string[]): Promise<TreeNode[]> {
        return this.ipc.call<TreeNode[]>('get_tree', { sourceId, nodePath });
    }

    execute(sourceId: string, script: string, database?: string): Promise<QueryResult> {
        return this.ipc.call<QueryResult>('execute_script', { sourceId, script, database });
    }

    previewTable(
        sourceId: string,
        target: string,
        limit: number,
        database?: string,
    ): Promise<QueryResult> {
        return this.ipc.call<QueryResult>('preview_table', { sourceId, target, database, limit });
    }
}
