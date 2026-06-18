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
    selector: 'mtx-command-palette',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'fixed inset-0 z-[100]' },
    template: `
    <div class="absolute inset-0 bg-[rgba(0,0,0,0.45)]" (click)="close()"></div>
    <div
      class="absolute top-20 left-1/2 -translate-x-1/2 w-[560px] max-w-[calc(100vw-48px)] bg-surface border border-border-strong rounded-lg shadow-[0_18px_48px_rgba(0,0,0,0.5)] overflow-hidden"
      (keydown)="onKeydown($event)"
    >
      <input
        #search
        class="w-full h-11 px-3 border-b border-border bg-transparent text-ink text-sm outline-none"
        type="text"
        placeholder="Search sources, queries, commands…"
        [value]="query()"
        (input)="setQuery($event)"
      />
      <div class="max-h-[360px] overflow-auto">
        @for (command of results(); track command.id; let i = $index) {
          <button
            class="flex items-center gap-3 w-full py-2 px-3 border-none bg-transparent text-ink cursor-pointer text-left"
            [class.bg-active]="i === selected()"
            (mouseenter)="selected.set(i)"
            (click)="execute(command)"
          >
            <span class="flex-1 text-[13px]">{{ command.title }}</span>
            @if (command.hint) {
              <span class="text-[11px] text-faint">{{ command.hint }}</span>
            }
          </button>
        } @empty {
          <div class="p-3 text-[13px] text-faint text-center">No matching commands</div>
        }
      </div>
    </div>
  `,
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
