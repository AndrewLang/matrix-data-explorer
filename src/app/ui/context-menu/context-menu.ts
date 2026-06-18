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
    template: `
    <div class="fixed inset-0 z-[900]" (click)="dismissed.emit()" (contextmenu)="onBackdrop($event)"></div>
    <ul
      class="fixed z-[901] min-w-[180px] m-0 p-1 list-none bg-surface border border-border-strong rounded-md shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
      [style.left.px]="x()"
      [style.top.px]="y()"
    >
      @for (item of items(); track item.id) {
        <li
          class="group flex items-center gap-2 p-2 rounded-md text-[13px] cursor-pointer"
          [ngClass]="item.danger ? 'text-danger hover:bg-danger hover:text-white' : 'text-ink hover:bg-hover'"
          (click)="select(item)"
        >
          <mtx-icon class="w-4 text-muted group-hover:text-inherit" [name]="item.icon" />
          <span>{{ item.label }}</span>
        </li>
      }
    </ul>
  `,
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
