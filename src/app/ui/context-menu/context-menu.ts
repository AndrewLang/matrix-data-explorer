import { NgClass } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    HostListener,
    input,
    output,
} from '@angular/core';

import { Icon } from '../icon/icon';

export interface ContextMenuItem {
    id: string;
    label: string;
    icon: string;
    danger?: boolean;
}

@Component({
    selector: 'mtx-context-menu',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon, NgClass],
    templateUrl: './context-menu.html',
})
export class ContextMenu {
    readonly x = input.required<number>();
    readonly y = input.required<number>();
    readonly items = input.required<ContextMenuItem[]>();
    readonly chosen = output<string>();
    readonly dismissed = output<void>();

    select(item: ContextMenuItem): void {
        this.chosen.emit(item.id);
    }

    onBackdrop(event: Event): void {
        event.preventDefault();
        this.dismissed.emit();
    }

    @HostListener('document:keydown.escape')
    onEscape(): void {
        this.dismissed.emit();
    }
}
