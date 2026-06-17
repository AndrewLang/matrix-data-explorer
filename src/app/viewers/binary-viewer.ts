import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { ValueViewerBase, ViewerKind } from './value-viewer-base';

@Component({
    selector: 'app-binary-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <div class="binary">
      <span class="size">{{ byteCount() }} bytes</span>
      <pre class="hex">{{ preview() }}</pre>
    </div>
  `,
    styles: [
        `
      .binary {
        display: flex;
        flex-direction: column;
        gap: var(--space-1);
      }
      .size {
        font-size: 11px;
        color: var(--color-text-faint);
      }
      .hex {
        margin: 0;
        padding: var(--space-2);
        background: var(--color-bg-input);
        border: 1px solid var(--color-border);
        border-radius: var(--radius);
        font-family: var(--font-mono);
        font-size: 12px;
        color: var(--color-text);
        white-space: pre-wrap;
        word-break: break-all;
        max-height: 240px;
        overflow: auto;
      }
    `,
    ],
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
