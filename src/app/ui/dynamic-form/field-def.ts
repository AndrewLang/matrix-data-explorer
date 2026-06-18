export type FieldKind = 'text' | 'number' | 'password' | 'checkbox' | 'select';

export type FieldValue = string | number | boolean;

export interface FieldOption {
    label: string;
    value: string;
}

export interface FieldCondition {
    field: string;
    equals: string[];
}

export interface FieldDef {
    key: string;
    label: string;
    kind: FieldKind;
    group?: string;
    placeholder?: string;
    helper?: string;
    required?: boolean;
    defaultValue?: FieldValue;
    options?: FieldOption[];
    visibleWhen?: FieldCondition;
}

export type FieldValues = Record<string, FieldValue>;

export class FieldGroup {
    constructor(
        readonly name: string,
        readonly fields: FieldDef[],
    ) { }
}

export class FormSchema {
    constructor(readonly fields: FieldDef[]) { }

    groups(): FieldGroup[] {
        const order: string[] = [];
        const buckets = new Map<string, FieldDef[]>();
        for (const field of this.fields) {
            const name = field.group ?? '';
            if (!buckets.has(name)) {
                buckets.set(name, []);
                order.push(name);
            }
            buckets.get(name)!.push(field);
        }
        return order.map((name) => new FieldGroup(name, buckets.get(name)!));
    }

    defaults(): FieldValues {
        const values: FieldValues = {};
        for (const field of this.fields) {
            values[field.key] = field.defaultValue ?? this.emptyValue(field.kind);
        }
        return values;
    }

    private emptyValue(kind: FieldKind): FieldValue {
        if (kind === 'checkbox') {
            return false;
        }
        if (kind === 'number') {
            return 0;
        }
        return '';
    }
}
