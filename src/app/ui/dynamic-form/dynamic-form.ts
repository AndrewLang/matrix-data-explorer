import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

import { FieldDef, FieldValue, FieldValues, FormSchema } from './field-def';
import { Select, SelectValue } from '../select/select';

@Component({
    selector: 'mtx-dynamic-form',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Select],
    templateUrl: './dynamic-form.html',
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

    setFromValue(field: FieldDef, value: SelectValue): void {
        this.setValue(field, value);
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
