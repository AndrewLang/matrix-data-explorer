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
import { ProviderIconService } from '../core/provider-icon.service';
import { VaultService } from '../core/vault.service';
import { DataSourceDetail, ProviderInfo } from '../models/data-source';
import { DialogShell } from '../ui/dialog-shell/dialog-shell';
import { DynamicForm } from '../ui/dynamic-form/dynamic-form';
import { FieldDef, FieldValues, FormSchema } from '../ui/dynamic-form/field-def';
import { Icon } from '../ui/icon/icon';
import { StatusDot } from '../ui/status-dot/status-dot';

type TestState = 'idle' | 'testing' | 'success' | 'error';

@Component({
    selector: 'mtx-connection-dialog',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DialogShell, DynamicForm, StatusDot, Icon],
    templateUrl: './connection-dialog.html',
})
export class ConnectionDialog implements OnInit {
    private readonly dataSource = inject(DataSourceService);
    private readonly vault = inject(VaultService);
    readonly icons = inject(ProviderIconService);

    readonly saved = output<void>();
    readonly closed = output<void>();
    readonly editSource = input<DataSourceDetail | null>(null);

    readonly providers = signal<ProviderInfo[]>([]);
    readonly selectedKind = signal<string | null>(null);
    readonly name = signal('');
    readonly group = signal('');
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
            this.group.set(edit.group ?? '');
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

    setGroup(event: Event): void {
        this.group.set((event.target as HTMLInputElement).value);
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
        this.testMessage.set('Testing connection...');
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
                group: this.group().trim(),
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
}
