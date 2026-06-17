import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { SelectionStore } from '../core/selection.store';
import { EmptyState } from '../ui/empty-state/empty-state';

interface InspectorField {
    name: string;
    dataType: string;
    value: unknown;
    complex: boolean;
    display: string;
}

@Component({
    selector: 'app-row-inspector',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [EmptyState],
    template: `
    @if (fields()) {
      <div class="nav">
        <button [disabled]="!canPrev()" (click)="prev()">◀</button>
        <span class="position">Row {{ position() }} of {{ total() }}</span>
        <button [disabled]="!canNext()" (click)="next()">▶</button>
      </div>
      <div class="fields">
        @for (field of fields()!; track field.name) {
          <div class="field">
            <div class="field-head">
              <span class="field-name">{{ field.name }}</span>
              <span class="field-type">{{ field.dataType }}</span>
              <button class="copy" title="Copy value" (click)="copy(field.display)">⧉</button>
            </div>
            @if (field.complex) {
              <pre class="value json">{{ field.display }}</pre>
            } @else {
              <div class="value" [class.null]="field.value === null">{{ field.display }}</div>
            }
          </div>
        }
      </div>
    } @else {
      <app-empty-state glyph="▥" title="No row selected" hint="Select a row to inspect it." />
    }
  `,
    styleUrl: './row-inspector.scss',
})
export class RowInspector {
    private readonly selection = inject(SelectionStore);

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
            const complex = this.isComplex(value);
            return {
                name: column.name,
                dataType: column.dataType,
                value,
                complex,
                display: this.format(value, complex),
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

    private isComplex(value: unknown): boolean {
        return typeof value === 'object' && value !== null;
    }

    private format(value: unknown, complex: boolean): string {
        if (value === null || value === undefined) {
            return 'NULL';
        }
        if (complex) {
            return JSON.stringify(value, null, 2);
        }
        return String(value);
    }
}
