import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { ValueViewerBase, ViewerKind } from './value-viewer-base';

@Component({
    selector: 'mtx-image-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    @if (src()) {
      <img class="max-w-full max-h-[320px] border border-border rounded-md" [src]="src()" alt="cell value" />
    } @else {
      <div class="p-2 text-xs text-faint">Image data is not displayable.</div>
    }
  `,
})
export class ImageViewer extends ValueViewerBase {
    readonly kind: ViewerKind = 'image';

    readonly src = computed(() => {
        const value = this.value();
        return typeof value === 'string' && value.startsWith('data:image') ? value : null;
    });
}
