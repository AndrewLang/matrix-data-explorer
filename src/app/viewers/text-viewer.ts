import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { ValueViewerBase, ViewerKind } from './value-viewer-base';

@Component({
    selector: 'mtx-text-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<pre class="m-0 p-2 bg-field border border-border rounded-md font-mono text-xs text-ink whitespace-pre-wrap break-words max-h-[320px] overflow-auto">{{ text() }}</pre>`,
})
export class TextViewer extends ValueViewerBase {
    readonly kind: ViewerKind = 'text';

    readonly text = computed(() => {
        const value = this.value();
        return value === null || value === undefined ? '' : String(value);
    });
}
