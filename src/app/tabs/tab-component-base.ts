import { Directive, input } from '@angular/core';

export type TabKind = 'table' | 'query' | 'container' | 'terminal' | 'log' | 'file';

export interface TabDescriptor {
    id: string;
    kind: TabKind;
    title: string;
    glyph: string;
    sourceId?: string;
    target?: string;
    database?: string;
    script?: string;
    savedQueryId?: string;
}

@Directive()
export abstract class TabComponentBase {
    readonly tab = input.required<TabDescriptor>();

    abstract readonly kind: TabKind;
}
