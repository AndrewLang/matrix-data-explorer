import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { ValueViewerBase, ViewerKind } from './value-viewer-base';

@Component({
    selector: 'app-json-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<pre class="viewer json">{{ formatted() }}</pre>`,
    styles: [
        `
      .viewer {
        margin: 0;
        padding: var(--space-2);
        background: var(--color-bg-input);
        border: 1px solid var(--color-border);
        border-radius: var(--radius);
        font-family: var(--font-mono);
        font-size: 12px;
        color: var(--color-text);
        white-space: pre-wrap;
        word-break: break-word;
        max-height: 320px;
        overflow: auto;
      }
    `,
    ],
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
