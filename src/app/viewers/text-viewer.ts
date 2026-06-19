import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { ValueViewerBase, ViewerKind } from './value-viewer-base';

@Component({
    selector: 'mtx-text-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './text-viewer.html',
})
export class TextViewer extends ValueViewerBase {
    readonly kind: ViewerKind = 'text';

    readonly text = computed(() => {
        const value = this.value();
        return value === null || value === undefined ? '' : String(value);
    });
}
