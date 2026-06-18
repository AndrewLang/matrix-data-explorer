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
    selector: 'mtx-row-inspector',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [EmptyState, ValueViewer, Icon],
    host: { class: 'block h-full overflow-auto' },
    template: `
    @if (fields()) {
      <div class="flex items-center justify-between gap-2 px-4 py-3 border-b border-border">
        <span class="text-xs text-muted">Row {{ position() }} of {{ total() }}</span>
        <div class="flex items-center gap-2">
          <button class="h-7 min-w-7 flex items-center justify-center border border-border bg-field text-ink rounded-md cursor-pointer disabled:opacity-40 disabled:cursor-default" [disabled]="!canPrev()" (click)="prev()"><mtx-icon name="chevron-left" /></button>
          <button class="h-7 min-w-7 flex items-center justify-center border border-border bg-field text-ink rounded-md cursor-pointer disabled:opacity-40 disabled:cursor-default" [disabled]="!canNext()" (click)="next()"><mtx-icon name="chevron-right" /></button>
        </div>
      </div>
      <div class="px-4">
        @for (field of fields()!; track field.name) {
          <div class="py-3 border-b border-border">
            @if (field.rich) {
              <div class="flex items-start justify-between gap-2 mb-2">
                <div class="min-w-0 break-words leading-snug">
                  <span class="block font-semibold text-muted text-[13px]">{{ field.name }}</span>
                  <span class="block text-faint text-[11px]">({{ field.dataType }})</span>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <div class="flex items-center rounded-md border border-border overflow-hidden">
                    <button
                      class="px-2.5 py-1 text-[11px] cursor-pointer"
                      [class.bg-active]="modeOf(field.name) === 'formatted'"
                      [class.text-accent]="modeOf(field.name) === 'formatted'"
                      [class.text-muted]="modeOf(field.name) !== 'formatted'"
                      (click)="setMode(field.name, 'formatted')"
                    >Formatted</button>
                    <button
                      class="px-2.5 py-1 text-[11px] cursor-pointer"
                      [class.bg-active]="modeOf(field.name) === 'raw'"
                      [class.text-accent]="modeOf(field.name) === 'raw'"
                      [class.text-muted]="modeOf(field.name) !== 'raw'"
                      (click)="setMode(field.name, 'raw')"
                    >Raw</button>
                  </div>
                  <button class="h-7 min-w-7 flex items-center justify-center border-none bg-transparent text-muted cursor-pointer hover:text-ink" title="Copy value" (click)="copy(field.display)">
                    <mtx-icon name="copy" />
                  </button>
                </div>
              </div>
              @if (modeOf(field.name) === 'formatted') {
                <mtx-value-viewer
                  [value]="field.value"
                  [dataType]="field.dataType"
                  [forced]="field.kind"
                />
              } @else {
                <div class="font-mono text-xs break-words text-ink">{{ field.display }}</div>
              }
            } @else {
              <div class="flex items-start justify-between gap-3">
                <div class="w-28 shrink-0 break-words leading-snug">
                  <span class="block font-semibold text-muted text-[13px]">{{ field.name }}</span>
                  <span class="block text-faint text-[11px]">({{ field.dataType }})</span>
                </div>
                <div
                  class="flex-1 min-w-0 text-[13px] break-words"
                  [class.text-null]="field.value === null"
                  [class.italic]="field.value === null"
                  [class.text-ink]="field.value !== null"
                >{{ field.display }}</div>
                <button class="h-6 min-w-6 flex items-center justify-center border-none bg-transparent text-muted cursor-pointer hover:text-ink shrink-0" title="Copy value" (click)="copy(field.display)">
                  <mtx-icon name="copy" />
                </button>
              </div>
            }
          </div>
        }
      </div>
    } @else {
      <mtx-empty-state glyph="table" title="No row selected" hint="Select a row to inspect it." />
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

    setMode(field: string, mode: FieldMode): void {
        this.modes.update((map) => ({ ...map, [field]: mode }));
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
