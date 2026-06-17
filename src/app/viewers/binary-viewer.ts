import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { ValueViewerBase, ViewerKind } from './value-viewer-base';

@Component({
    selector: 'app-binary-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <div class="flex flex-col gap-1">
      <span class="text-[11px] text-faint">{{ byteCount() }} bytes</span>
      <pre class="m-0 p-2 bg-field border border-border rounded-md font-mono text-xs text-ink whitespace-pre-wrap break-all max-h-[240px] overflow-auto">{{ preview() }}</pre>
    </div>
  `,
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
