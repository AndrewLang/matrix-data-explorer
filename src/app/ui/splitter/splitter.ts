import { ChangeDetectionStrategy, Component, output } from '@angular/core';

@Component({
    selector: 'app-splitter',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: 'shrink-0 self-stretch w-1 cursor-col-resize bg-border/0 hover:bg-accent transition-colors',
        '(pointerdown)': 'onPointerDown($event)',
        '(pointermove)': 'onPointerMove($event)',
        '(pointerup)': 'onPointerUp($event)',
        '(pointercancel)': 'onPointerUp($event)',
    },
    template: '',
})
export class Splitter {
    readonly resize = output<number>();

    private dragging = false;
    private lastX = 0;

    onPointerDown(event: PointerEvent): void {
        this.dragging = true;
        this.lastX = event.clientX;
        (event.target as HTMLElement).setPointerCapture(event.pointerId);
        event.preventDefault();
    }

    onPointerMove(event: PointerEvent): void {
        if (!this.dragging) {
            return;
        }
        const delta = event.clientX - this.lastX;
        this.lastX = event.clientX;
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
}
