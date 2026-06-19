import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { ValueViewerBase, ViewerKind } from './value-viewer-base';

@Component({
    selector: 'mtx-image-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './image-viewer.html',
})
export class ImageViewer extends ValueViewerBase {
    readonly kind: ViewerKind = 'image';

    readonly src = computed(() => {
        const value = this.value();
        return typeof value === 'string' && value.startsWith('data:image') ? value : null;
    });
}
