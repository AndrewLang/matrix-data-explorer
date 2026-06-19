import {
    ChangeDetectionStrategy,
    Component,
    effect,
    inject,
    input,
    output,
    signal,
} from '@angular/core';

import { ProviderIconService } from '../core/provider-icon.service';
import { Icon } from '../ui/icon/icon';
import { TreeNodeModel } from './tree-node-component-base';

interface RuntimeNode {
    model: TreeNodeModel;
    path: string[];
    depth: number;
    expanded: boolean;
    loading: boolean;
    loaded: boolean;
    children: RuntimeNode[];
}

interface VisibleRow {
    node: RuntimeNode;
}

@Component({
    selector: 'mtx-tree-view',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    templateUrl: './tree-view.html',
})
export class TreeView {
    private readonly icons = inject(ProviderIconService);

    readonly roots = input.required<TreeNodeModel[]>();
    readonly sourceKind = input('');
    readonly loadChildren = input.required<(path: string[]) => Promise<TreeNodeModel[]>>();
    readonly activated = output<TreeNodeModel>();

    private nodes: RuntimeNode[] = [];
    private readonly revision = signal(0);

    readonly rows = (): VisibleRow[] => {
        this.revision();
        const rows: VisibleRow[] = [];
        this.collect(this.nodes, rows);
        return rows;
    };

    constructor() {
        effect(() => {
            this.nodes = this.roots().map((model) => this.toRuntime(model, [model.id], 0));
            this.bump();
        });
    }

    onRow(node: RuntimeNode): void {
        if (node.model.expandable) {
            void this.toggle(node);
            return;
        }
        this.activated.emit(node.model);
    }

    glyphFor(node: RuntimeNode): string {
        if (node.model.glyph) {
            return node.model.glyph;
        }
        switch (node.model.kind) {
            case 'database':
                return 'database-fill';
            case 'schema':
                return 'diagram-2';
            case 'folder':
                return 'folder2';
            case 'table':
                return 'table';
            case 'view':
                return 'eye';
            case 'container':
                return 'box-seam';
            case 'file':
                return 'file-earmark';
            default:
                return 'dot';
        }
    }

    iconColorFor(node: RuntimeNode): string {
        return '';
    }

    private async toggle(node: RuntimeNode): Promise<void> {
        node.expanded = !node.expanded;
        if (node.expanded && !node.loaded) {
            node.loading = true;
            this.bump();
            const children = await this.loadChildren()(node.path);
            node.children = children.map((model) =>
                this.toRuntime(model, [...node.path, model.id], node.depth + 1),
            );
            node.loaded = true;
            node.loading = false;
        }
        this.bump();
    }

    private collect(nodes: RuntimeNode[], rows: VisibleRow[]): void {
        for (const node of nodes) {
            rows.push({ node });
            if (node.expanded) {
                this.collect(node.children, rows);
            }
        }
    }

    private toRuntime(model: TreeNodeModel, path: string[], depth: number): RuntimeNode {
        return {
            model,
            path,
            depth,
            expanded: false,
            loading: false,
            loaded: false,
            children: [],
        };
    }

    private bump(): void {
        this.revision.update((value) => value + 1);
    }
}
