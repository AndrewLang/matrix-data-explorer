import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { ValueViewerBase, ViewerKind } from './value-viewer-base';

@Component({
    selector: 'mtx-json-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './json-viewer.html',
})
export class JsonViewer extends ValueViewerBase {
    readonly kind: ViewerKind = 'json';

    readonly formatted = computed(() => {
        const value = this.value();
        try {
            const parsed = typeof value === 'string' ? JSON.parse(value) : value;
            return JSON.stringify(parsed, null, 2);
        } catch {
            return String(value);
        }
    });
}
