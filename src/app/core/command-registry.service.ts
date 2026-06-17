import { Injectable, inject } from '@angular/core';

import { Command } from '../models/command';
import { DataSourceService } from './data-source.service';
import { SavedQueryService } from './saved-query.service';
import { UiStore } from './ui.store';
import { WorkspaceStore } from './workspace.store';

@Injectable({ providedIn: 'root' })
export class CommandRegistry {
    private readonly ui = inject(UiStore);
    private readonly dataSource = inject(DataSourceService);
    private readonly workspace = inject(WorkspaceStore);
    private readonly savedQueries = inject(SavedQueryService);

    all(): Command[] {
        const commands: Command[] = [
            {
                id: 'settings',
                title: 'Open Settings',
                hint: 'Preferences',
                run: () => this.ui.openSettings(),
            },
        ];
        for (const source of this.dataSource.sources()) {
            commands.push({
                id: `connect:${source.id}`,
                title: `Connect: ${source.name}`,
                hint: source.kind,
                run: () => void this.dataSource.connect(source.id),
            });
            commands.push({
                id: `query:${source.id}`,
                title: `New Query: ${source.name}`,
                hint: 'Open query tab',
                run: () => this.workspace.openQuery(source.id, source.name),
            });
            for (const query of this.savedQueries.bySource()[source.id] ?? []) {
                commands.push({
                    id: `saved:${query.id}`,
                    title: `Run Saved: ${query.name}`,
                    hint: source.name,
                    run: () =>
                        this.workspace.openQuery(source.id, query.name, query.script, query.id),
                });
            }
        }
        return commands;
    }

    search(term: string): Command[] {
        const needle = term.trim().toLowerCase();
        const commands = this.all();
        if (!needle) {
            return commands;
        }
        return commands.filter(
            (command) =>
                command.title.toLowerCase().includes(needle) ||
                (command.hint?.toLowerCase().includes(needle) ?? false),
        );
    }
}
