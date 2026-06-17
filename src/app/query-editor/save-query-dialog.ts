import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

import { SAVED_QUERY_FOLDERS } from '../models/saved-query';
import { DialogShell } from '../ui/dialog-shell/dialog-shell';

export interface SaveQueryRequest {
    name: string;
    folder: string;
}

@Component({
    selector: 'app-save-query-dialog',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DialogShell],
    template: `
    <app-dialog-shell title="Save Query" subtitle="Store this script under the data source" (dismissed)="closed.emit()">
      <div class="form">
        <label class="field">
          <span class="label">Name</span>
          <input type="text" [value]="name()" (input)="setName($event)" placeholder="Daily report" />
        </label>
        <label class="field">
          <span class="label">Folder</span>
          <select [value]="folder()" (change)="setFolder($event)">
            @for (option of folders; track option) {
              <option [value]="option">{{ option }}</option>
            }
          </select>
        </label>
      </div>
      <div footer class="actions">
        <button class="ghost" (click)="closed.emit()">Cancel</button>
        <button class="primary" [disabled]="!name().trim()" (click)="confirm()">Save</button>
      </div>
    </app-dialog-shell>
  `,
    styles: [
        `
      .form {
        display: flex;
        flex-direction: column;
        gap: var(--space-3);
        min-width: 360px;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: var(--space-1);
      }
      .label {
        font-size: 12px;
        color: var(--color-text-muted);
      }
      input,
      select {
        height: 30px;
        padding: 0 var(--space-2);
        background: var(--color-bg-input);
        border: 1px solid var(--color-border);
        border-radius: var(--radius);
        color: var(--color-text);
      }
      .actions {
        display: flex;
        justify-content: flex-end;
        gap: var(--space-2);
      }
      button {
        height: 30px;
        padding: 0 var(--space-3);
        border-radius: var(--radius);
        cursor: pointer;
      }
      .ghost {
        background: transparent;
        border: 1px solid var(--color-border);
        color: var(--color-text);
      }
      .primary {
        background: var(--color-accent);
        border: 1px solid var(--color-accent);
        color: #ffffff;
      }
      .primary:disabled {
        opacity: 0.5;
        cursor: default;
      }
    `,
    ],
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
