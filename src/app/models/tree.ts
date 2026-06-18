import { TreeNodeKind } from '../tree/tree-node-component-base';

export interface TreeNode {
    id: string;
    kind: TreeNodeKind;
    label: string;
    glyph?: string;
    expandable: boolean;
    children?: TreeNode[];
    database?: string;
}
