import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

import { SAVED_QUERY_FOLDERS } from '../models/saved-query';
import { DialogShell } from '../ui/dialog-shell/dialog-shell';

export interface SaveQueryRequest {
    name: string;
    folder: string;
}

@Component({
    selector: 'mtx-save-query-dialog',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DialogShell],
    template: `
    <mtx-dialog-shell title="Save Query" subtitle="Store this script under the data source" (dismissed)="closed.emit()">
      <div class="flex flex-col gap-3 min-w-[360px]">
        <label class="flex flex-col gap-1">
          <span class="text-xs text-muted">Name</span>
          <input type="text" class="control" [value]="name()" (input)="setName($event)" placeholder="Daily report" />
        </label>
        <label class="flex flex-col gap-1">
          <span class="text-xs text-muted">Folder</span>
          <select class="control" [value]="folder()" (change)="setFolder($event)">
            @for (option of folders; track option) {
              <option [value]="option">{{ option }}</option>
            }
          </select>
        </label>
      </div>
      <div footer class="flex justify-end gap-2 w-full">
        <button class="btn btn-ghost" (click)="closed.emit()">Cancel</button>
        <button class="btn btn-primary" [disabled]="!name().trim()" (click)="confirm()">Save</button>
      </div>
    </mtx-dialog-shell>
  `,
})
export class SaveQueryDialog {
    readonly defaultName = input('');
    readonly defaultFolder = input<string>(SAVED_QUERY_FOLDERS[0]);
    readonly saved = output<SaveQueryRequest>();
    readonly closed = output<void>();

    readonly folders = SAVED_QUERY_FOLDERS;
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

    setFolder(event: Event): void {
        this.folder.set((event.target as HTMLSelectElement).value);
    }

    confirm(): void {
        const name = this.name().trim();
        if (!name) {
            return;
        }
        this.saved.emit({ name, folder: this.folder() });
    }
}
