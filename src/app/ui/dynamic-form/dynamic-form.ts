import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

import { FieldDef, FieldValue, FieldValues, FormSchema } from './field-def';

@Component({
    selector: 'mtx-dynamic-form',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <div class="flex flex-col gap-6">
      @for (group of groups(); track group.name) {
        <section class="flex flex-col gap-3">
          @if (group.name) {
            <h4 class="m-0 text-xs font-semibold uppercase tracking-[0.04em] text-muted">{{ group.name }}</h4>
          }
          @for (field of group.fields; track field.key) {
            <div class="flex flex-col gap-1">
              @if (field.kind !== 'checkbox') {
                <label class="text-muted text-xs" [attr.for]="field.key">{{ field.label }}</label>
              }

              @switch (field.kind) {
                @case ('select') {
                  <select
                    class="control"
                    [id]="field.key"
                    [value]="stringValue(field.key)"
                    (change)="setFrom(field, $event)"
                  >
                    @for (option of field.options ?? []; track option.value) {
                      <option [value]="option.value">{{ option.label }}</option>
                    }
                  </select>
                }
                @case ('checkbox') {
                  <label class="inline-flex items-center gap-2 text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      [id]="field.key"
                      [checked]="boolValue(field.key)"
                      (change)="setFrom(field, $event)"
                    />
                    <span>{{ field.label }}</span>
                  </label>
                }
                @case ('number') {
                  <input
                    type="number"
                    class="control"
                    [id]="field.key"
                    [value]="stringValue(field.key)"
                    [placeholder]="field.placeholder ?? ''"
                    (input)="setFrom(field, $event)"
                  />
                }
                @case ('password') {
                  <input
                    type="password"
                    class="control"
                    [id]="field.key"
                    [value]="stringValue(field.key)"
                    [placeholder]="field.placeholder ?? ''"
                    (input)="setFrom(field, $event)"
                  />
                }
                @default {
                  <input
                    type="text"
                    class="control"
                    [id]="field.key"
                    [value]="stringValue(field.key)"
                    [placeholder]="field.placeholder ?? ''"
                    (input)="setFrom(field, $event)"
                  />
                }
              }

              @if (field.helper) {
                <small class="text-faint text-[11px]">{{ field.helper }}</small>
              }
            </div>
          }
        </section>
      }
    </div>
  `,
})
export class DynamicForm {
    readonly fields = input.required<FieldDef[]>();
    readonly values = model.required<FieldValues>();

    private readonly visibleFields = computed(() =>
        this.fields().filter((field) => this.isVisible(field)),
    );
    private readonly schema = computed(() => new FormSchema(this.visibleFields()));

    groups() {
        return this.schema().groups();
    }

    private isVisible(field: FieldDef): boolean {
        const condition = field.visibleWhen;
        if (!condition) {
            return true;
        }
        const actual = this.values()[condition.field];
        return condition.equals.includes(
            actual === undefined || actual === null ? '' : String(actual),
        );
    }

    stringValue(key: string): string {
        const value = this.values()[key];
        return value === undefined || value === null ? '' : String(value);
    }

    boolValue(key: string): boolean {
        return this.values()[key] === true;
    }

    setFrom(field: FieldDef, event: Event): void {
        const target = event.target as HTMLInputElement | HTMLSelectElement;
        this.setValue(field, this.readValue(field, target));
    }

    private readValue(field: FieldDef, target: HTMLInputElement | HTMLSelectElement): FieldValue {
        if (field.kind === 'checkbox') {
            return (target as HTMLInputElement).checked;
        }
        if (field.kind === 'number') {
            return Number(target.value);
        }
        return target.value;
    }

    private setValue(field: FieldDef, value: FieldValue): void {
        this.values.update((current) => ({ ...current, [field.key]: value }));
    }
}
