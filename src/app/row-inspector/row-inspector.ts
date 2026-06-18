import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { SelectionStore } from '../core/selection.store';
import { EmptyState } from '../ui/empty-state/empty-state';
import { Icon } from '../ui/icon/icon';
import { ValueViewer } from '../viewers/value-viewer';
import { ViewerKind } from '../viewers/value-viewer-base';
import { ViewerKindResolver } from '../viewers/viewer-kind';

interface InspectorField {
    name: string;
    dataType: string;
    value: unknown;
    kind: ViewerKind;
    rich: boolean;
    display: string;
}

type FieldMode = 'formatted' | 'raw';

@Component({
    selector: 'app-row-inspector',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [EmptyState, ValueViewer, Icon],
    host: { class: 'block h-full overflow-auto' },
    template: `
    @if (fields()) {
      <div class="flex items-center justify-between gap-2 px-4 py-3 border-b border-border">
        <span class="text-xs text-muted">Row {{ position() }} of {{ total() }}</span>
        <div class="flex items-center gap-2">
          <button class="h-6 min-w-6 border border-border bg-field text-ink rounded-md cursor-pointer disabled:opacity-40 disabled:cursor-default" [disabled]="!canPrev()" (click)="prev()"><app-icon name="chevron-left" /></button>
          <button class="h-6 min-w-6 border border-border bg-field text-ink rounded-md cursor-pointer disabled:opacity-40 disabled:cursor-default" [disabled]="!canNext()" (click)="next()"><app-icon name="chevron-right" /></button>
        </div>
      </div>
      <div class="px-4 py-2">
        @for (field of fields()!; track field.name) {
          <div class="py-3 border-b border-border">
            <div class="flex items-center gap-2 mb-2">
              <span class="font-semibold text-ink text-xs">{{ field.name }}</span>
              <span class="text-faint text-[11px] mr-auto">{{ field.dataType }}</span>
              @if (field.rich) {
                <button
                  class="border border-border bg-field text-muted rounded-md text-[10px] py-px px-1.5 cursor-pointer hover:text-ink hover:border-border-strong"
                  (click)="toggleMode(field.name)"
                  [title]="modeOf(field.name) === 'formatted' ? 'Show raw' : 'Show formatted'"
                >
                  {{ modeOf(field.name) === 'formatted' ? 'Raw' : 'Formatted' }}
                </button>
              }
              <button class="border-none bg-transparent text-muted cursor-pointer hover:text-ink" title="Copy value" (click)="copy(field.display)">
                <app-icon name="clipboard" />
              </button>
            </div>
            @if (field.rich && modeOf(field.name) === 'formatted') {
              <app-value-viewer
                [value]="field.value"
                [dataType]="field.dataType"
                [forced]="field.kind"
              />
            } @else {
              <div class="font-mono text-xs break-words" [class.text-null]="field.value === null" [class.italic]="field.value === null" [class.text-ink]="field.value !== null">{{ field.display }}</div>
            }
          </div>
        }
      </div>
    } @else {
      <app-empty-state glyph="table" title="No row selected" hint="Select a row to inspect it." />
    }
  `,
})
export class RowInspector {
    private readonly selection = inject(SelectionStore);
    private readonly modes = signal<Record<string, FieldMode>>({});

    readonly total = computed(() => this.selection.selection()?.rows.length ?? 0);
    readonly position = computed(() => (this.selection.selection()?.index ?? 0) + 1);
    readonly canPrev = computed(() => (this.selection.selection()?.index ?? 0) > 0);
    readonly canNext = computed(() => {
        const current = this.selection.selection();
        return current ? current.index < current.rows.length - 1 : false;
    });

    readonly fields = computed<InspectorField[] | null>(() => {
        const current = this.selection.selection();
        const row = this.selection.current();
        if (!current || !row) {
            return null;
        }
        return current.columns.map((column, index) => {
            const value = row[index] ?? null;
            const kind = ViewerKindResolver.resolve(value, column.dataType);
            return {
                name: column.name,
                dataType: column.dataType,
                value,
                kind,
                rich: value !== null && kind !== 'text',
                display: this.format(value),
            };
        });
    });

    prev(): void {
        this.selection.move(-1);
    }

    next(): void {
        this.selection.move(1);
    }

    copy(text: string): void {
        void navigator.clipboard?.writeText(text);
    }

    modeOf(field: string): FieldMode {
        return this.modes()[field] ?? 'formatted';
    }

    toggleMode(field: string): void {
        const next = this.modeOf(field) === 'formatted' ? 'raw' : 'formatted';
        this.modes.update((map) => ({ ...map, [field]: next }));
    }

    private format(value: unknown): string {
        if (value === null || value === undefined) {
            return 'NULL';
        }
        if (typeof value === 'object') {
            return JSON.stringify(value, null, 2);
        }
        return String(value);
    }
}
