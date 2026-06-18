import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

export type SplitterOrientation = 'vertical' | 'horizontal';

@Component({
    selector: 'mtx-splitter',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '[class]': 'hostClass()',
        '(pointerdown)': 'onPointerDown($event)',
        '(pointermove)': 'onPointerMove($event)',
        '(pointerup)': 'onPointerUp($event)',
        '(pointercancel)': 'onPointerUp($event)',
    },
    template: '',
})
export class Splitter {
    readonly orientation = input<SplitterOrientation>('vertical');
    readonly resize = output<number>();

    readonly hostClass = computed(() =>
        this.orientation() === 'horizontal'
            ? 'shrink-0 self-stretch h-1 cursor-row-resize bg-border/0 hover:bg-accent transition-colors'
            : 'shrink-0 self-stretch w-1 cursor-col-resize bg-border/0 hover:bg-accent transition-colors',
    );

    private dragging = false;
    private last = 0;

    onPointerDown(event: PointerEvent): void {
        this.dragging = true;
        this.last = this.position(event);
        (event.target as HTMLElement).setPointerCapture(event.pointerId);
        event.preventDefault();
    }

    onPointerMove(event: PointerEvent): void {
        if (!this.dragging) {
            return;
        }
        const current = this.position(event);
        const delta = current - this.last;
        this.last = current;
        if (delta !== 0) {
            this.resize.emit(delta);
        }
    }

    onPointerUp(event: PointerEvent): void {
        if (!this.dragging) {
            return;
        }
        this.dragging = false;
        const target = event.target as HTMLElement;
        if (target.hasPointerCapture(event.pointerId)) {
            target.releasePointerCapture(event.pointerId);
        }
    }

    private position(event: PointerEvent): number {
        return this.orientation() === 'horizontal' ? event.clientY : event.clientX;
    }
}
