import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

import { SAVED_QUERY_FOLDERS } from '../models/saved-query';
import { DialogShell } from '../ui/dialog-shell/dialog-shell';
import { Select, SelectOption, SelectValue } from '../ui/select/select';

export interface SaveQueryRequest {
    name: string;
    folder: string;
}

@Component({
    selector: 'mtx-save-query-dialog',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DialogShell, Select],
    templateUrl: './save-query-dialog.html',
})
export class SaveQueryDialog {
    readonly defaultName = input('');
    readonly defaultFolder = input<string>(SAVED_QUERY_FOLDERS[0]);
    readonly saved = output<SaveQueryRequest>();
    readonly closed = output<void>();

    readonly folders = SAVED_QUERY_FOLDERS;
    readonly folderOptions: SelectOption[] = SAVED_QUERY_FOLDERS.map((folder) => ({
        label: folder,
        value: folder,
    }));
    readonly name = signal('');
    readonly folder = signal<string>(SAVED_QUERY_FOLDERS[0]);

    constructor() {
        queueMicrotask(() => {
            this.name.set(this.defaultName());
            this.folder.set(this.defaultFolder());
        });
    }

    setName(event: Event): void {
        this.name.set((event.target as HTMLInputElement).value);
    }

    setFolder(value: SelectValue): void {
        this.folder.set(String(value));
    }

    confirm(): void {
        const name = this.name().trim();
        if (!name) {
            return;
        }
        this.saved.emit({ name, folder: this.folder() });
    }
}
