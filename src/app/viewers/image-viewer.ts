import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { ValueViewerBase, ViewerKind } from './value-viewer-base';

@Component({
    selector: 'app-image-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    @if (src()) {
      <img class="image" [src]="src()" alt="cell value" />
    } @else {
      <div class="hint">Image data is not displayable.</div>
    }
  `,
    styles: [
        `
      .image {
        max-width: 100%;
        max-height: 320px;
        border: 1px solid var(--color-border);
        border-radius: var(--radius);
      }
      .hint {
        padding: var(--space-2);
        font-size: 12px;
        color: var(--color-text-faint);
      }
    `,
    ],
})
export class ImageViewer extends ValueViewerBase {
    readonly kind: ViewerKind = 'image';

    readonly src = computed(() => {
        const value = this.value();
        return typeof value === 'string' && value.startsWith('data:image') ? value : null;
    });
}
