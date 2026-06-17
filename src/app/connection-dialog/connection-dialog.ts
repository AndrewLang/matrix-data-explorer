import {
    ChangeDetectionStrategy,
    Component,
    OnInit,
    computed,
    inject,
    input,
    output,
    signal,
} from '@angular/core';

import { DataSourceService } from '../core/data-source.service';
import { VaultService } from '../core/vault.service';
import { DataSourceDetail, ProviderInfo } from '../models/data-source';
import { DialogShell } from '../ui/dialog-shell/dialog-shell';
import { DynamicForm } from '../ui/dynamic-form/dynamic-form';
import { FieldDef, FieldValues, FormSchema } from '../ui/dynamic-form/field-def';
import { Icon } from '../ui/icon/icon';
import { StatusDot } from '../ui/status-dot/status-dot';

type TestState = 'idle' | 'testing' | 'success' | 'error';

@Component({
    selector: 'app-connection-dialog',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DialogShell, DynamicForm, StatusDot, Icon],
    template: `
    <app-dialog-shell
      [title]="isEdit() ? 'Edit Data Source' : 'Add New Data Source'"
      [subtitle]="
        isEdit()
          ? 'Update the connection details.'
          : 'Choose a provider and configure the connection.'
      "
      (dismissed)="closed.emit()"
    >
      <div class="layout">
        <ul class="providers" [class.locked]="isEdit()">
          @for (provider of providers(); track provider.kind) {
            <li
              class="provider"
              [class.active]="provider.kind === selectedKind()"
              (click)="selectProvider(provider)"
            >
              <app-icon class="glyph" [name]="glyphFor(provider.kind)" />
              <span class="name">{{ provider.displayName }}</span>
            </li>
          }
          @if (!isEdit()) {
            <li class="provider muted">More coming soon…</li>
          }
        </ul>

        <div class="form">
          @if (selected()) {
            <div class="field">
              <label for="connection-name">Connection Name</label>
              <input
                id="connection-name"
                type="text"
                [value]="name()"
                (input)="setName($event)"
                placeholder="My database"
              />
              <small class="helper">A friendly name shown in the data source list.</small>
            </div>

            <app-dynamic-form [fields]="schema()" [(values)]="values" />

            @if (needsMaster()) {
              <div class="field">
                <label for="master-password">Master Password</label>
                <input
                  id="master-password"
                  type="password"
                  [value]="master()"
                  (input)="setMaster($event)"
                  placeholder="Protects saved passwords"
                />
                <small class="helper">
                  Set once to encrypt saved credentials with AES-256.
                </small>
              </div>
            }
          } @else {
            <p class="hint">Select a provider to begin.</p>
          }
        </div>
      </div>

      <div footer class="footer">
        <button
          type="button"
          class="test"
          [disabled]="!selected() || testState() === 'testing'"
          (click)="test()"
        >
          Test Connection
        </button>
        @if (testState() !== 'idle') {
          <span class="status">
            <app-status-dot [state]="testDotState()" />
            <span class="message">{{ testMessage() }}</span>
          </span>
        }
        <span class="spacer"></span>
        <button type="button" class="secondary" (click)="closed.emit()">Cancel</button>
        <button type="button" class="primary" [disabled]="!canSave()" (click)="save()">
          Save
        </button>
      </div>
    </app-dialog-shell>
  `,
    styleUrl: './connection-dialog.scss',
})
export class ConnectionDialog implements OnInit {
    private readonly dataSource = inject(DataSourceService);
    private readonly vault = inject(VaultService);

    readonly saved = output<void>();
    readonly closed = output<void>();
    readonly editSource = input<DataSourceDetail | null>(null);

    readonly providers = signal<ProviderInfo[]>([]);
    readonly selectedKind = signal<string | null>(null);
    readonly name = signal('');
    readonly values = signal<FieldValues>({});
    readonly master = signal('');
    readonly testState = signal<TestState>('idle');
    readonly testMessage = signal('');

    readonly selected = computed(
        () => this.providers().find((provider) => provider.kind === this.selectedKind()) ?? null,
    );
    readonly schema = computed(() => this.selected()?.schema ?? []);
    readonly hasSecret = computed(() => {
        const secretField = this.schema().find((field: FieldDef) => field.kind === 'password');
        if (!secretField) {
            return false;
        }
        const value = this.values()[secretField.key];
        return typeof value === 'string' && value.length > 0;
    });
    readonly needsMaster = computed(
        () => this.hasSecret() && this.vault.status() !== 'unlocked',
    );
    readonly isEdit = computed(() => this.editSource() !== null);
    readonly canSave = computed(() => this.selected() !== null && this.name().trim().length > 0);

    constructor() {
        void this.vault.refresh();
    }

    ngOnInit(): void {
        void this.load();
    }

    async load(): Promise<void> {
        const providers = await this.dataSource.loadProviders();
        this.providers.set(providers);
        const edit = this.editSource();
        if (edit) {
            const provider = providers.find((item) => item.kind === edit.kind);
            const defaults = provider ? new FormSchema(provider.schema).defaults() : {};
            this.selectedKind.set(edit.kind);
            this.name.set(edit.name);
            this.values.set({ ...defaults, ...edit.values });
            return;
        }
        if (providers.length && !this.selectedKind()) {
            this.selectProvider(providers[0]);
        }
    }

    setMaster(event: Event): void {
        this.master.set((event.target as HTMLInputElement).value);
    }

    selectProvider(provider: ProviderInfo): void {
        if (this.isEdit()) {
            return;
        }
        this.selectedKind.set(provider.kind);
        this.values.set(new FormSchema(provider.schema).defaults());
        this.testState.set('idle');
        this.testMessage.set('');
    }

    setName(event: Event): void {
        this.name.set((event.target as HTMLInputElement).value);
    }

    testDotState(): 'connected' | 'connecting' | 'error' {
        const state = this.testState();
        if (state === 'success') {
            return 'connected';
        }
        if (state === 'error') {
            return 'error';
        }
        return 'connecting';
    }

    async test(): Promise<void> {
        const kind = this.selectedKind();
        if (!kind) {
            return;
        }
        this.testState.set('testing');
        this.testMessage.set('Testing connection…');
        try {
            await this.dataSource.test(kind, this.values());
            this.testState.set('success');
            this.testMessage.set('Connection successful');
        } catch (error) {
            this.testState.set('error');
            this.testMessage.set(String(error));
        }
    }

    async save(): Promise<void> {
        const kind = this.selectedKind();
        if (!kind) {
            return;
        }
        try {
            if (this.needsMaster()) {
                await this.vault.ensureReady(this.master());
            }
            const edit = this.editSource();
            const payload = {
                name: this.name().trim(),
                kind,
                favorite: edit?.favorite ?? false,
                values: this.values(),
            };
            if (edit) {
                await this.dataSource.update(edit.id, payload);
            } else {
                await this.dataSource.add(payload);
            }
            this.saved.emit();
        } catch (error) {
            this.testState.set('error');
            this.testMessage.set(String(error));
        }
    }

    glyphFor(kind: string): string {
        switch (kind) {
            case 'postgres':
                return 'database';
            case 'sqlserver':
                return 'database-fill';
            case 'mysql':
                return 'database-gear';
            case 'sqlite':
                return 'file-earmark-binary';
            case 'mongodb':
                return 'tree';
            case 'redis':
                return 'hdd-stack';
            case 'docker':
                return 'box-seam';
            case 'ssh':
                return 'terminal';
            case 'azureblob':
                return 'cloud';
            case 's3':
                return 'bucket';
            case 'elasticsearch':
                return 'search';
            default:
                return 'hdd-network';
        }
    }
}
