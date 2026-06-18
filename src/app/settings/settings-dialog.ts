import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';

import { SettingsService } from '../core/settings.service';
import { UiStore } from '../core/ui.store';
import { DEFAULT_SETTINGS, Settings } from '../models/settings';
import { DialogShell } from '../ui/dialog-shell/dialog-shell';
import { DynamicForm } from '../ui/dynamic-form/dynamic-form';
import { FieldDef, FieldValues } from '../ui/dynamic-form/field-def';

interface SettingsSection {
    id: string;
    label: string;
    key?: keyof Settings;
}

@Component({
    selector: 'mtx-settings-dialog',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DialogShell, DynamicForm],
    template: `
    <mtx-dialog-shell title="Settings" subtitle="Preferences" (dismissed)="close()">
      <div class="flex min-w-[640px] min-h-[360px] max-h-[60vh]">
        <nav class="flex flex-col w-[180px] border-r border-border pr-2 overflow-auto">
          @for (section of sections; track section.id) {
            <button
              class="text-left p-2 border-none bg-transparent rounded-md cursor-pointer text-[13px] hover:bg-hover"
              [class.text-muted]="section.id !== activeId()"
              [class.text-ink]="section.id === activeId()"
              [class.bg-active]="section.id === activeId()"
              (click)="select(section.id)"
            >
              {{ section.label }}
            </button>
          }
        </nav>
        <div class="flex-1 px-3 overflow-auto">
          @if (activeFields().length) {
            <mtx-dynamic-form [fields]="activeFields()" [(values)]="values" />
          } @else {
            <div class="text-faint">
              <h3 class="my-2 text-muted">{{ activeSection()?.label }}</h3>
              <p>This section is coming soon.</p>
            </div>
          }
        </div>
      </div>
      <div footer class="flex items-center gap-2 w-full">
        <button class="btn btn-ghost" (click)="restoreDefaults()">Restore Defaults</button>
        <span class="flex-1"></span>
        <button class="btn btn-ghost" (click)="close()">Cancel</button>
        <button class="btn btn-primary" (click)="save()">Save</button>
      </div>
    </mtx-dialog-shell>
  `,
})
export class SettingsDialog implements OnInit {
    private readonly settings = inject(SettingsService);
    private readonly ui = inject(UiStore);

    readonly sections: SettingsSection[] = [
        { id: 'general', label: 'General', key: 'general' },
        { id: 'appearance', label: 'Appearance', key: 'appearance' },
        { id: 'workspace', label: 'Workspace', key: 'workspace' },
        { id: 'editor', label: 'Editor' },
        { id: 'query', label: 'Query' },
        { id: 'dataGrid', label: 'Data Grid', key: 'data' },
        { id: 'dataSources', label: 'Data Sources' },
        { id: 'ssh', label: 'SSH' },
        { id: 'docker', label: 'Docker' },
        { id: 'shortcuts', label: 'Keyboard Shortcuts' },
        { id: 'extensions', label: 'Extensions' },
        { id: 'privacy', label: 'Privacy' },
        { id: 'about', label: 'About' },
    ];

    readonly draft = signal<Settings>(structuredClone(DEFAULT_SETTINGS));
    readonly activeId = signal('general');
    readonly values = signal<FieldValues>({});

    readonly activeSection = computed(
        () => this.sections.find((section) => section.id === this.activeId()) ?? null,
    );
    readonly activeFields = computed(() => this.fieldsFor(this.activeSection()?.key));

    async ngOnInit(): Promise<void> {
        const loaded = this.settings.settings() ?? (await this.settings.load());
        this.draft.set(structuredClone(loaded));
        this.loadValues();
    }

    select(id: string): void {
        this.writeBack();
        this.activeId.set(id);
        this.loadValues();
    }

    restoreDefaults(): void {
        this.draft.set(structuredClone(DEFAULT_SETTINGS));
        this.loadValues();
    }

    async save(): Promise<void> {
        this.writeBack();
        await this.settings.save(this.draft());
        this.ui.closeSettings();
    }

    close(): void {
        this.ui.closeSettings();
    }

    private loadValues(): void {
        const key = this.activeSection()?.key;
        this.values.set(key ? { ...(this.draft()[key] as unknown as FieldValues) } : {});
    }

    private writeBack(): void {
        const key = this.activeSection()?.key;
        if (!key) {
            return;
        }
        this.draft.update((current) => ({ ...current, [key]: { ...this.values() } }) as Settings);
    }

    private fieldsFor(key: keyof Settings | undefined): FieldDef[] {
        switch (key) {
            case 'general':
                return [
                    {
                        key: 'language',
                        label: 'Language',
                        kind: 'select',
                        options: [{ label: 'English', value: 'English' }],
                    },
                    {
                        key: 'onStart',
                        label: 'On start',
                        kind: 'select',
                        options: [
                            { label: 'Open last workspace', value: 'openLastWorkspace' },
                            { label: 'New workspace', value: 'newWorkspace' },
                        ],
                    },
                    { key: 'showWelcomePage', label: 'Show welcome page', kind: 'checkbox' },
                    { key: 'checkForUpdates', label: 'Check for updates automatically', kind: 'checkbox' },
                    { key: 'startMinimized', label: 'Start minimized', kind: 'checkbox' },
                ];
            case 'appearance':
                return [
                    {
                        key: 'theme',
                        label: 'Theme',
                        kind: 'select',
                        options: [
                            { label: 'Dark', value: 'Dark' },
                            { label: 'Light', value: 'Light' },
                        ],
                    },
                    {
                        key: 'density',
                        label: 'UI Density',
                        kind: 'select',
                        options: [
                            { label: 'Comfortable', value: 'Comfortable' },
                            { label: 'Compact', value: 'Compact' },
                        ],
                    },
                    { key: 'showTrayIcon', label: 'Show icon in system tray', kind: 'checkbox' },
                ];
            case 'workspace':
                return [
                    { key: 'directory', label: 'Workspace directory', kind: 'text', placeholder: '/path/to/workspace' },
                    { key: 'restoreTabs', label: 'Restore open tabs on startup', kind: 'checkbox' },
                    { key: 'rememberLastSource', label: 'Remember last active data source', kind: 'checkbox' },
                ];
            case 'data':
                return [
                    { key: 'queryResultsLimit', label: 'Query results limit', kind: 'number' },
                    { key: 'maxCellSizeMb', label: 'Max text/binary cell size (MB)', kind: 'number' },
                    { key: 'useSmartViewers', label: 'Use Smart Viewers for JSON/XML/Images', kind: 'checkbox' },
                ];
            default:
                return [];
        }
    }
}
