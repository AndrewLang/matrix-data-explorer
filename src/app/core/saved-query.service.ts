import { Injectable, inject, signal } from '@angular/core';

import { SavedQuery } from '../models/saved-query';
import { IpcService } from './ipc.service';

@Injectable({ providedIn: 'root' })
export class SavedQueryService {
    private readonly ipc = inject(IpcService);
    private readonly state = signal<Record<string, SavedQuery[]>>({});

    readonly bySource = this.state.asReadonly();

    async refresh(sourceId: string): Promise<SavedQuery[]> {
        const queries = await this.ipc.call<SavedQuery[]>('list_saved_queries', { sourceId });
        this.state.update((map) => ({ ...map, [sourceId]: queries }));
        return queries;
    }

    async save(query: SavedQuery): Promise<void> {
        await this.ipc.call<void>('save_query', { query });
        await this.refresh(query.dataSourceId);
    }

    async remove(query: SavedQuery): Promise<void> {
        await this.ipc.call<void>('delete_saved_query', { id: query.id });
        await this.refresh(query.dataSourceId);
    }

    listFor(sourceId: string): SavedQuery[] {
        return this.state()[sourceId] ?? [];
    }
}
