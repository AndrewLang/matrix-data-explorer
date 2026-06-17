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
    selector: 'app-context-menu',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    template: `
    <div class="backdrop" (click)="dismissed.emit()" (contextmenu)="onBackdrop($event)"></div>
    <ul class="menu" [style.left.px]="x()" [style.top.px]="y()">
      @for (item of items(); track item.id) {
        <li class="item" [class.danger]="item.danger" (click)="select(item)">
          <app-icon class="icon" [name]="item.icon" />
          <span class="label">{{ item.label }}</span>
        </li>
      }
    </ul>
  `,
    styleUrl: './context-menu.scss',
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
