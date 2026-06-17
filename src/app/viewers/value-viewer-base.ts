import { Directive, input } from '@angular/core';

export type ViewerKind = 'json' | 'xml' | 'text' | 'image' | 'binary';

@Directive()
export abstract class ValueViewerBase {
    readonly value = input.required<unknown>();

    abstract readonly kind: ViewerKind;
}
