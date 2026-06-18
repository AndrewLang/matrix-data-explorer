import { Directive, input, output } from '@angular/core';

export type TreeNodeKind =
    | 'dataSource'
    | 'database'
    | 'schema'
    | 'folder'
    | 'table'
    | 'view'
    | 'query'
    | 'container'
    | 'file';

export interface TreeNodeModel {
    id: string;
    kind: TreeNodeKind;
    label: string;
    glyph?: string;
    expandable?: boolean;
    children?: TreeNodeModel[];
    database?: string;
}

@Directive()
export abstract class TreeNodeComponentBase {
    readonly node = input.required<TreeNodeModel>();
    readonly activated = output<TreeNodeModel>();
}
