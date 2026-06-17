import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

import { FieldDef, FieldValue, FieldValues, FormSchema } from './field-def';

@Component({
    selector: 'app-dynamic-form',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <div class="dynamic-form">
      @for (group of groups(); track group.name) {
        <section class="group">
          @if (group.name) {
            <h4 class="group-title">{{ group.name }}</h4>
          }
          @for (field of group.fields; track field.key) {
            <div class="field" [class.inline]="field.kind === 'checkbox'">
              @if (field.kind !== 'checkbox') {
                <label [attr.for]="field.key">{{ field.label }}</label>
              }

              @switch (field.kind) {
                @case ('select') {
                  <select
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
                  <label class="checkbox">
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
                    [id]="field.key"
                    [value]="stringValue(field.key)"
                    [placeholder]="field.placeholder ?? ''"
                    (input)="setFrom(field, $event)"
                  />
                }
                @case ('password') {
                  <input
                    type="password"
                    [id]="field.key"
                    [value]="stringValue(field.key)"
                    [placeholder]="field.placeholder ?? ''"
                    (input)="setFrom(field, $event)"
                  />
                }
                @default {
                  <input
                    type="text"
                    [id]="field.key"
                    [value]="stringValue(field.key)"
                    [placeholder]="field.placeholder ?? ''"
                    (input)="setFrom(field, $event)"
                  />
                }
              }

              @if (field.helper) {
                <small class="helper">{{ field.helper }}</small>
              }
            </div>
          }
        </section>
      }
    </div>
  `,
    styleUrl: './dynamic-form.scss',
})
export class DynamicForm {
    readonly fields = input.required<FieldDef[]>();
    readonly values = model.required<FieldValues>();

    private readonly schema = computed(() => new FormSchema(this.fields()));

    groups() {
        return this.schema().groups();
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
