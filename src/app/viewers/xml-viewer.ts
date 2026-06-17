import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { ValueViewerBase, ViewerKind } from './value-viewer-base';

@Component({
    selector: 'app-xml-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<pre class="viewer xml">{{ formatted() }}</pre>`,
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
export class XmlViewer extends ValueViewerBase {
    readonly kind: ViewerKind = 'xml';

    readonly formatted = computed(() => this.indent(String(this.value())));

    private indent(xml: string): string {
        const normalized = xml.replace(/>\s*</g, '><').trim();
        const tokens = normalized.replace(/></g, '>\n<').split('\n');
        let depth = 0;
        return tokens
            .map((token) => {
                if (/^<\/.+>/.test(token)) {
                    depth = Math.max(0, depth - 1);
                }
                const line = `${'  '.repeat(depth)}${token}`;
                if (/^<[^/!?][^>]*[^/]>$/.test(token)) {
                    depth += 1;
                }
                return line;
            })
            .join('\n');
    }
}
