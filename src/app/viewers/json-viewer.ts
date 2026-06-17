import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { ValueViewerBase, ViewerKind } from './value-viewer-base';

@Component({
    selector: 'app-json-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<pre class="m-0 p-2 bg-field border border-border rounded-md font-mono text-xs text-ink whitespace-pre-wrap break-words max-h-[320px] overflow-auto">{{ formatted() }}</pre>`,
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
