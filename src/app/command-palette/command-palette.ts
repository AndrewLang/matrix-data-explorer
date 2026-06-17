import {
    AfterViewInit,
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    ElementRef,
    inject,
    signal,
    viewChild,
} from '@angular/core';

import { CommandRegistry } from '../core/command-registry.service';
import { UiStore } from '../core/ui.store';
import { Command } from '../models/command';

@Component({
    selector: 'app-command-palette',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <div class="backdrop" (click)="close()"></div>
    <div class="palette" (keydown)="onKeydown($event)">
      <input
        #search
        class="search"
        type="text"
        placeholder="Search sources, queries, commands…"
        [value]="query()"
        (input)="setQuery($event)"
      />
      <div class="list">
        @for (command of results(); track command.id; let i = $index) {
          <button
            class="item"
            [class.active]="i === selected()"
            (mouseenter)="selected.set(i)"
            (click)="execute(command)"
          >
            <span class="title">{{ command.title }}</span>
            @if (command.hint) {
              <span class="hint">{{ command.hint }}</span>
            }
          </button>
        } @empty {
          <div class="empty">No matching commands</div>
        }
      </div>
    </div>
  `,
    styleUrl: './command-palette.scss',
})
export class CommandPalette implements AfterViewInit {
    private readonly registry = inject(CommandRegistry);
    private readonly ui = inject(UiStore);
    private readonly searchBox = viewChild.required<ElementRef<HTMLInputElement>>('search');

    readonly query = signal('');
    readonly selected = signal(0);
    readonly results = computed(() => this.registry.search(this.query()));

    constructor() {
        effect(() => {
            this.results();
            this.selected.set(0);
        });
    }

    ngAfterViewInit(): void {
        this.searchBox().nativeElement.focus();
    }

    setQuery(event: Event): void {
        this.query.set((event.target as HTMLInputElement).value);
    }

    onKeydown(event: KeyboardEvent): void {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            this.move(1);
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            this.move(-1);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            const command = this.results()[this.selected()];
            if (command) {
                this.execute(command);
            }
        } else if (event.key === 'Escape') {
            this.close();
        }
    }

    execute(command: Command): void {
        command.run();
        this.close();
    }

    close(): void {
        this.ui.closePalette();
    }

    private move(delta: number): void {
        const count = this.results().length;
        if (!count) {
            return;
        }
        this.selected.set((this.selected() + delta + count) % count);
    }
}
