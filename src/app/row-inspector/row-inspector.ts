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
    template: `
    @if (fields()) {
      <div class="nav">
        <button [disabled]="!canPrev()" (click)="prev()"><app-icon name="chevron-left" /></button>
        <span class="position">Row {{ position() }} of {{ total() }}</span>
        <button [disabled]="!canNext()" (click)="next()"><app-icon name="chevron-right" /></button>
      </div>
      <div class="fields">
        @for (field of fields()!; track field.name) {
          <div class="field">
            <div class="field-head">
              <span class="field-name">{{ field.name }}</span>
              <span class="field-type">{{ field.dataType }}</span>
              @if (field.rich) {
                <button
                  class="mode"
                  (click)="toggleMode(field.name)"
                  [title]="modeOf(field.name) === 'formatted' ? 'Show raw' : 'Show formatted'"
                >
                  {{ modeOf(field.name) === 'formatted' ? 'Raw' : 'Formatted' }}
                </button>
              }
              <button class="copy" title="Copy value" (click)="copy(field.display)">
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
              <div class="value" [class.null]="field.value === null">{{ field.display }}</div>
            }
          </div>
        }
      </div>
    } @else {
      <app-empty-state glyph="table" title="No row selected" hint="Select a row to inspect it." />
    }
  `,
    styleUrl: './row-inspector.scss',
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
