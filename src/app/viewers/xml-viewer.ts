import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { ValueViewerBase, ViewerKind } from './value-viewer-base';

@Component({
    selector: 'mtx-xml-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './xml-viewer.html',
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
