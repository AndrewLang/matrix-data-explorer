import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

import { Icon } from '../icon/icon';

export type SelectValue = string | number;

export interface SelectOption {
    label: string;
    value: SelectValue;
}

@Component({
    selector: 'mtx-select',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    templateUrl: './select.html',
    host: { class: 'block min-w-0' },
})
export class Select {
    readonly id = input('');
    readonly ariaLabel = input('');
    readonly disabled = input(false);
    readonly options = input.required<readonly SelectOption[]>();
    readonly value = model<SelectValue>('');

    readonly stringValue = computed(() => String(this.value()));

    isSelected(value: SelectValue): boolean {
        return String(value) === this.stringValue();
    }

    onChange(event: Event): void {
        const selected = (event.target as HTMLSelectElement).value;
        const option = this.options().find((item) => String(item.value) === selected);
        this.value.set(option?.value ?? selected);
    }
}
