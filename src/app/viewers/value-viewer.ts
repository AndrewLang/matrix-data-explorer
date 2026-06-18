import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { BinaryViewer } from './binary-viewer';
import { ImageViewer } from './image-viewer';
import { JsonViewer } from './json-viewer';
import { TextViewer } from './text-viewer';
import { ViewerKind } from './value-viewer-base';
import { ViewerKindResolver } from './viewer-kind';
import { XmlViewer } from './xml-viewer';

@Component({
    selector: 'mtx-value-viewer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [JsonViewer, XmlViewer, TextViewer, ImageViewer, BinaryViewer],
    template: `
    @switch (kind()) {
      @case ('json') {
        <mtx-json-viewer [value]="value()" />
      }
      @case ('xml') {
        <mtx-xml-viewer [value]="value()" />
      }
      @case ('image') {
        <mtx-image-viewer [value]="value()" />
      }
      @case ('binary') {
        <mtx-binary-viewer [value]="value()" />
      }
      @default {
        <mtx-text-viewer [value]="value()" />
      }
    }
  `,
})
export class ValueViewer {
    readonly value = input.required<unknown>();
    readonly dataType = input('');
    readonly forced = input<ViewerKind | null>(null);

    readonly kind = computed(
        () => this.forced() ?? ViewerKindResolver.resolve(this.value(), this.dataType()),
    );
}
