import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { ValueViewerBase, ViewerKind } from './value-viewer-base';

@Component({
    selector: 'mtx-binary-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './binary-viewer.html',
})
export class BinaryViewer extends ValueViewerBase {
    readonly kind: ViewerKind = 'binary';

    private readonly hex = computed(() => {
        const value = this.value();
        if (typeof value !== 'string') {
            return '';
        }
        return value.startsWith('0x') ? value.slice(2) : value;
    });

    readonly byteCount = computed(() => Math.ceil(this.hex().length / 2));

    readonly preview = computed(() => {
        const grouped = this.hex().toUpperCase().match(/.{1,2}/g) ?? [];
        return grouped.join(' ');
    });
}
